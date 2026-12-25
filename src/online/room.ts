// One online game: seats, permissions, deals and fines around the rules engine.
// Pure logic with no sockets or storage, so it can be tested directly. The Durable Object in worker/ wraps it.
import { COLORS, GOALS, MAX_SEATS, NAME_LENGTH } from '../colors'
import { ALL_LOTS, type Lot } from '../engine/data'
import { debtor, newGame, reduce, cleanRules, rulesOf, tradeBlock, tradeOpen, type Action, type Bundle, type Rules, type State } from '../engine/engine'
import { TERMS } from '../names'

export interface Seat { name: string; token: string; leftAt: number | null }
export interface Offer { id: number; from: number; to: number; give: Bundle; get: Bundle }
export interface Fine { amount: number; agreed: number[] }

export interface Room {
  id: string
  /** Goes up with every change to the game, so a click on an outdated screen can be refused. */
  v: number
  goal: number
  /** Missing in rooms made before there were house rules. */
  rules?: Rules
  locked: boolean
  seats: Seat[]
  game: State | null
  offers: Offer[]
  offerId: number
  fine: Fine | null
  /** When the current lot opened or last drew a bid. */
  bidAt: number
  touched: number
}

/** What one player is sent. No tokens, no card order, no random seed. */
export interface RoomView {
  id: string
  v: number
  you: number
  host: number
  goal: number
  rules: Rules
  locked: boolean
  seats: { name: string; awayFor: number | null }[]
  absentAfter: number
  game: State | null
  offers: Offer[]
  fine: Fine | null
  soldIn: number
}

export type ToServer =
  | { t: 'create' | 'join'; name: string; token: string }
  | { t: 'claim'; seat: number; token: string }
  | { t: 'goal'; goal: number }
  | { t: 'rules'; rules: Rules }
  | { t: 'lock'; on: boolean }
  | { t: 'start' | 'leave' | 'rematch' }
  | { t: 'act'; v: number; action: Action }
  | { t: 'offer'; to: number; give: Bundle; get: Bundle }
  | { t: 'answer'; id: number; accept: boolean }
  | { t: 'fine'; amount: number }

export type ToClient =
  | { t: 'room'; room: RoomView }
  /** The game has started: pick an absent farmer to take over. */
  | { t: 'choose'; seats: { seat: number; name: string }[] }
  /** fatal means this player is not in the room. */
  | { t: 'error'; text: string; fatal?: boolean }

export interface Env {
  now: number
  /** How long a seat must be empty before others may cover for it. */
  absentAfter: number
  /** The auctioneer must wait this long after the last bid. */
  soldAfter: number
  connected: (seat: number) => boolean
  random: () => number
}

export const roomId = (name: string) =>
  name.normalize('NFKC').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40)
const cleanName = (s: unknown) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH) : '')
const validToken = (s: unknown): s is string => typeof s === 'string' && s.length >= 16 && s.length <= 80

export const newRoom = (id: string, now: number): Room => ({
  id, v: 1, goal: 250_000, locked: false, seats: [], game: null, offers: [], offerId: 0, fine: null, bidAt: 0, touched: now,
})

export const isAbsent = (room: Room, seat: number, env: Env) =>
  !env.connected(seat) && env.now - (room.seats[seat].leftAt ?? env.now) >= env.absentAfter
/** The first seat, or the next one along while that player is away. */
export function hostOf(room: Room, env: Env): number {
  const i = room.seats.findIndex((_, k) => !isAbsent(room, k, env))
  return Math.max(0, i)
}

export function view(room: Room, you: number, env: Env): RoomView {
  return {
    id: room.id, v: room.v, you, host: hostOf(room, env), goal: room.goal, rules: rulesOf(room), locked: room.locked,
    seats: room.seats.map((s, i) => ({ name: s.name, awayFor: env.connected(i) ? null : env.now - (s.leftAt ?? env.now) })),
    absentAfter: env.absentAfter,
    game: room.game && { ...room.game, seed: 0, rng: 0, otb: [], fates: [], expenses: [] },
    offers: room.offers.filter(o => o.from === you || o.to === you),
    fine: room.fine,
    soldIn: room.game?.auction?.lot ? Math.max(0, room.bidAt + env.soldAfter - env.now) : 0,
  }
}

/** Whose decision an action is. null means it cannot be sent as a plain action. */
export function decider(st: State, a: Action): number | null {
  switch (a.type) {
    case 'roll': case 'continue': case 'harvest': case 'estate': case 'buy': case 'repay': case 'callAudit': case 'endTurn':
      return st.current
    case 'loan': case 'bid': return a.player
    case 'bankrupt': return debtor(st)?.id ?? null
    case 'auctionLot': case 'sold': return st.auction?.auctioneer ?? null
    default: return null
  }
}
/** What others may do for someone who is away: only what keeps the game moving. */
export function coverable(st: State, a: Action): boolean {
  switch (a.type) {
    case 'roll': case 'continue': case 'harvest': case 'endTurn': case 'bankrupt': case 'auctionLot': case 'sold': return true
    case 'estate': return !a.accept
    case 'loan': return debtor(st)?.id === a.player
    default: return false
  }
}
/** Everyone who has to agree on an audit fine. */
export const jurors = (st: State, absent: (seat: number) => boolean) =>
  st.players.filter(p => !p.out && p.id !== st.current && !absent(p.id)).map(p => p.id)

export type Entry = { seat: number } | { error: string } | { choose: { seat: number; name: string }[] }

/** Someone connects. Returns their seat, or why they do not get one. */
export function enter(room: Room | null, msg: ToServer, env: Env): Entry {
  if ((msg.t !== 'create' && msg.t !== 'join' && msg.t !== 'claim') || !validToken(msg.token)) return { error: 'That did not make sense to the server.' }
  if (!room) return { error: 'There is no game with that name. Check the spelling, or create it.' }
  const mine = room.seats.findIndex(s => s.token === msg.token)
  if (mine >= 0) return { seat: mine }
  if (msg.t === 'create' && room.seats.length) return { error: 'That name is taken. Join that game, or pick another name.' }
  if (room.locked) return { error: 'The host has locked this game.' }

  if (msg.t === 'claim') {
    const s = room.game && Number.isInteger(msg.seat) ? room.seats[msg.seat] : undefined
    if (!s || !isAbsent(room, msg.seat, env)) return { error: 'That farmer is still at the table.' }
    s.token = msg.token
    return { seat: msg.seat }
  }
  if (room.game) {
    const free = room.seats.map((s, seat) => ({ seat, name: s.name })).filter(s => isAbsent(room, s.seat, env))
    return free.length ? { choose: free } : { error: 'That game has already started, and every seat is taken.' }
  }
  if (room.seats.length >= MAX_SEATS) return { error: 'That game is full.' }
  let name = cleanName(msg.name)
  if (!name) {
    let n = room.seats.length + 1
    do name = `${TERMS.defaultPlayer} ${n++}`.slice(-NAME_LENGTH)
    while (room.seats.some(s => s.name === name))
  }
  if (room.seats.some(s => s.name.toLowerCase() === name.toLowerCase())) return { error: 'Someone in that game already uses that name.' }
  room.seats.push({ name, token: msg.token, leftAt: null })
  return { seat: room.seats.length - 1 }
}

function cleanBundle(x: unknown): Bundle | null {
  const b = x as Bundle | null
  const lots = (a: unknown): a is Lot[] => Array.isArray(a) && a.length <= 200 && a.every(l => ALL_LOTS.includes(l))
  if (!b || !Number.isSafeInteger(b.cash) || b.cash < 0 || !lots(b.options) || !lots(b.lots)) return null
  return { cash: b.cash, options: [...b.options], lots: [...b.lots] }
}

function play(room: Room, action: Action, env: Env): string | null {
  const before = room.game!
  // Fresh randomness for every action, so nobody can work out the next roll from the last ones.
  const next = reduce({ ...before, rng: Math.floor(env.random() * 2 ** 32) | 0 }, action)
  // reduce hands back what it was given when an action is illegal, and a fresh copy otherwise.
  if (next.players === before.players) return 'That is not possible right now.'
  room.game = next
  room.v++
  if (action.type === 'bid' || action.type === 'auctionLot') room.bidAt = env.now
  if (next.card?.kind !== 'penalty') room.fine = null
  room.offers = next.phase === 'over' ? [] : room.offers.filter(o => !tradeBlock(next, { type: 'trade', a: o.from, b: o.to, give: o.give, get: o.get }))
  return null
}

/** A seated player's message. Changes the room, or returns why it was refused. May throw on nonsense; work on a copy. */
export function handle(room: Room, seat: number, msg: ToServer, env: Env): string | null {
  const st = room.game
  const host = hostOf(room, env) === seat
  const absent = (i: number) => isAbsent(room, i, env)
  switch (msg.t) {
    case 'goal':
      if (!host || st || !GOALS.some(([g]) => g === msg.goal)) return 'Only the host can change that.'
      room.goal = msg.goal
      return null
    case 'rules': {
      if (!host) return 'Only the host can change that.'
      const rules = cleanRules(msg.rules)
      if (!rules) return 'That house rule is not allowed.'
      room.rules = rules
      return st && st.phase !== 'over' ? play(room, { type: 'rules', rules }, env) : null
    }
    case 'lock':
      if (!host) return 'Only the host can lock the game.'
      room.locked = msg.on === true
      return null
    case 'leave':
      // Once a game has started the seat stays, so its owner can come back.
      if (!st) room.seats.splice(seat, 1)
      return null
    case 'start':
      if (!host || st) return 'Only the host can start the game.'
      if (room.seats.length < 2) return 'You need at least two farmers.'
      room.game = newGame(room.seats.map((s, i) => ({ name: s.name, color: COLORS[i] })), Math.floor(env.random() * 2 ** 32), room.goal, room.rules)
      room.v++
      return null
    case 'rematch':
      if (!host || st?.phase !== 'over') return 'Only the host can start another game.'
      room.game = null
      room.offers = []
      room.fine = null
      room.v++
      return null
  }
  if (!st || st.phase === 'over') return 'There is no game in progress.'
  switch (msg.t) {
    case 'act': {
      const a = msg.action
      // A bid names its amount, so it is safe on a slightly old screen. Other clicks could hit the wrong card.
      if (a.type !== 'bid' && msg.v !== room.v) return 'The table changed just before you clicked. Have another look.'
      if (a.type === 'timeUp') return host ? play(room, a, env) : 'Only the host can end the game.'
      const who = decider(st, a)
      if (who === null || !st.players[who]) return 'That is not possible right now.'
      if (who !== seat && !(absent(who) && coverable(st, a))) return `That is up to ${st.players[who].name}.`
      if (a.type === 'sold' && env.now < room.bidAt + env.soldAfter) return 'Give everyone a moment to bid.'
      return play(room, a, env)
    }
    case 'offer': {
      const give = cleanBundle(msg.give), get = cleanBundle(msg.get)
      if (!give || !get) return 'That deal did not make sense to the server.'
      const why = tradeBlock(st, { type: 'trade', a: seat, b: msg.to, give, get })
      if (why) return why
      room.offers = [...room.offers.filter(o => o.from !== seat), { id: ++room.offerId, from: seat, to: msg.to, give, get }]
      return null
    }
    case 'answer': {
      const o = room.offers.find(x => x.id === msg.id && (x.to === seat || (x.from === seat && !msg.accept)))
      if (!o) return 'That offer is gone.'
      if (msg.accept && !tradeOpen(st, o.from, o.to)) return 'Finish what is on the table first.'
      room.offers = room.offers.filter(x => x !== o)
      return msg.accept ? play(room, { type: 'trade', a: o.from, b: o.to, give: o.give, get: o.get }, env) : null
    }
    case 'fine': {
      if (st.card?.kind !== 'penalty') return 'There is no fine to set.'
      const jury = jurors(st, absent)
      // With everyone else away, nobody is there to fine them.
      if (!jury.length && seat === st.current) return play(room, { type: 'penalty', amount: 0 }, env)
      if (!jury.includes(seat)) return 'The other farmers set the fine.'
      if (!Number.isInteger(msg.amount) || msg.amount < 0 || msg.amount > st.card.max) return 'That fine is not allowed.'
      const agreed = room.fine?.amount === msg.amount ? room.fine.agreed : []
      room.fine = { amount: msg.amount, agreed: [...new Set([...agreed, seat])] }
      return jury.every(j => room.fine!.agreed.includes(j)) ? play(room, { type: 'penalty', amount: msg.amount }, env) : null
    }
  }
  return 'That did not make sense to the server.'
}
