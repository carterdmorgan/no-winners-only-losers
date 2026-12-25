import { describe, expect, it } from 'vitest'
import { reduce } from '../engine/engine'
import { enter, handle, hostOf, newRoom, roomId, view, type Env, type Room, type ToServer } from './room'

const token = (i: number) => `token-number-${i}-xxxxxxxx`
function setup(n = 3, started = true) {
  let now = 1_000_000
  const online = new Set<number>()
  let r = 1
  const env = (): Env => ({
    now, absentAfter: 60_000, soldAfter: 5000, connected: i => online.has(i),
    random: () => (r = (r * 16807) % 2147483647) / 2147483647,
  })
  const room: Room = newRoom('test', now)
  for (let i = 0; i < n; i++) {
    expect(enter(room, { t: i ? 'join' : 'create', name: `P${i}`, token: token(i) }, env())).toEqual({ seat: i })
    online.add(i)
  }
  const say = (seat: number, msg: ToServer) => handle(room, seat, msg, env())
  const act = (seat: number, action: any) => say(seat, { t: 'act', v: room.v, action })
  if (started) { expect(say(0, { t: 'start' })).toBeNull(); room.game!.current = 0 }
  return {
    room, say, act, env,
    join: (msg: ToServer) => enter(room, msg, env()),
    drop: (i: number) => { online.delete(i); room.seats[i].leftAt = now },
    back: (i: number) => { online.add(i); room.seats[i].leftAt = null },
    wait: (ms: number) => { now += ms },
  }
}
const none = { cash: 0, options: [], lots: [] }

describe('joining', () => {
  it('treats spacing and case in game names alike', () => {
    expect(roomId('  Smith Family! ')).toBe('smith-family')
    expect(roomId('///')).toBe('')
  })
  it('needs an existing game to join and a free name to create', () => {
    const { env, join } = setup(1, false)
    expect(enter(null, { t: 'join', name: 'A', token: token(9) }, env())).toHaveProperty('error')
    expect(join({ t: 'create', name: 'A', token: token(9) })).toHaveProperty('error')
    expect(join({ t: 'join', name: 'p0', token: token(9) })).toHaveProperty('error')
  })
  it('gives a returning token its own seat, even when locked', () => {
    const g = setup()
    g.say(0, { t: 'lock', on: true })
    expect(g.join({ t: 'join', name: 'x', token: token(1) })).toEqual({ seat: 1 })
    expect(g.join({ t: 'join', name: 'x', token: token(9) })).toEqual({ error: 'The host has locked this game.' })
  })
  it('lets a newcomer take over only a seat that has been empty for a while', () => {
    const g = setup()
    const claim: ToServer = { t: 'claim', seat: 1, token: token(9) }
    g.drop(1)
    expect(g.join(claim)).toHaveProperty('error')
    g.wait(60_000)
    expect(g.join({ t: 'join', name: 'x', token: token(9) })).toEqual({ choose: [{ seat: 1, name: 'P1' }] })
    expect(g.join(claim)).toEqual({ seat: 1 })
    g.back(1)
    expect(g.join({ t: 'join', name: 'x', token: token(1) })).toHaveProperty('error')
  })
  it('stops at six farmers, and only the host starts with two or more', () => {
    const g = setup(6, false)
    expect(g.join({ t: 'join', name: 'x', token: token(9) })).toEqual({ error: 'That game is full.' })
    expect(g.say(1, { t: 'start' })).toMatch(/host/)
    expect(setup(1, false).say(0, { t: 'start' })).toMatch(/two/)
  })
})

describe('house rules', () => {
  it('are set by the host before the start, and carried into the game', () => {
    const g = setup(2, false), set = (seat: number, yearInterest: any) => g.say(seat, { t: 'rules', rules: { yearInterest, propertyFee: false } })
    expect(set(1, 10)).toMatch(/host/)
    for (const bad of [-1, 2.5, 101, '10', null, NaN]) expect(set(0, bad)).toMatch(/not allowed/)
    expect(set(0, 12)).toBeNull()
    expect(view(g.room, 1, g.env()).rules).toEqual({ yearInterest: 12, propertyFee: false })
    g.say(0, { t: 'start' })
    expect(g.room.game!.rules).toEqual({ yearInterest: 12, propertyFee: false })
    expect(set(1, 5)).toMatch(/host/)
    expect(g.say(0, { t: 'rules', rules: { yearInterest: 5, propertyFee: 'yes' as any } })).toMatch(/not allowed/)
    expect(set(0, 5)).toBeNull()
    expect(g.room.game!.rules).toEqual({ yearInterest: 5, propertyFee: false })
    expect(g.act(1, { type: 'rules', rules: { yearInterest: 0, propertyFee: false } })).not.toBeNull()
    expect(g.act(0, { type: 'rules', rules: { yearInterest: 0, propertyFee: false } })).not.toBeNull()
  })
})

describe('secrets', () => {
  it('never sends tokens, card order or random state', () => {
    const g = setup()
    const text = JSON.stringify(view(g.room, 0, g.env()))
    expect(text).not.toContain('token-number')
    expect(view(g.room, 0, g.env()).game).toMatchObject({ seed: 0, rng: 0, otb: [], fates: [], expenses: [] })
  })
  it('shows an offer only to the two farmers in it', () => {
    const g = setup()
    g.say(0, { t: 'offer', to: 1, give: { ...none, cash: 100 }, get: none })
    expect([0, 1, 2].map(i => view(g.room, i, g.env()).offers.length)).toEqual([1, 1, 0])
  })
})

describe('permissions', () => {
  it('only the current farmer rolls, once per screen', () => {
    const g = setup()
    expect(g.act(1, { type: 'roll' })).toBe('That is up to P0.')
    const roll: ToServer = { t: 'act', v: g.room.v, action: { type: 'roll' } }
    expect(g.say(0, roll)).toBeNull()
    expect(g.say(0, roll)).toMatch(/changed/)
  })
  it('refuses direct trades, fines and other people’s money', () => {
    const g = setup()
    expect(g.act(0, { type: 'trade', a: 1, b: 0, give: { ...none, cash: 5000 }, get: none })).not.toBeNull()
    expect(g.act(0, { type: 'penalty', amount: 0 })).not.toBeNull()
    expect(g.act(0, { type: 'loan', player: 1, notes: 1 })).toBe('That is up to P1.')
    expect(g.act(1, { type: 'timeUp' })).toMatch(/host/)
    expect(g.act(0, { type: 'nonsense' })).not.toBeNull()
    expect(g.act(0, { type: 'endTurn' })).toBe('That is not possible right now.')
  })
  it('lets others keep the game moving for someone who is away, but not spend for them', () => {
    const g = setup()
    g.drop(0)
    expect(g.act(1, { type: 'roll' })).toBe('That is up to P0.')
    g.wait(60_000)
    expect(g.act(1, { type: 'repay', amount: 1000 })).toBe('That is up to P0.')
    expect(g.act(1, { type: 'loan', player: 0, notes: 1 })).toBe('That is up to P0.')
    expect(g.act(1, { type: 'roll' })).toBeNull()
    expect(hostOf(g.room, g.env())).toBe(1)
  })
})

describe('deals', () => {
  it('needs the other side to accept', () => {
    const g = setup()
    expect(g.say(2, { t: 'offer', to: 1, give: { ...none, cash: 2000 }, get: { ...none, lots: ['hay'] } })).toBeNull()
    const id = g.room.offers[0].id
    expect(g.say(2, { t: 'answer', id, accept: true })).toMatch(/gone/)
    expect(g.say(0, { t: 'answer', id, accept: true })).toMatch(/gone/)
    expect(g.say(1, { t: 'answer', id, accept: true })).toBeNull()
    expect(g.room.game!.players[2]).toMatchObject({ cash: 3000, hay: 20 })
    expect(g.room.offers).toEqual([])
  })
  it('rejects malformed bundles and drops offers that stop being possible', () => {
    const g = setup()
    for (const give of [{ ...none, lots: ['__proto__'] }, { ...none, cash: 0.5 }, { ...none, cash: -5 }, null] as any[])
      expect(g.say(0, { t: 'offer', to: 1, give, get: none })).not.toBeNull()
    g.say(0, { t: 'offer', to: 1, give: { ...none, cash: 5000 }, get: none })
    expect(g.act(0, { type: 'repay', amount: 1000 })).toBeNull()
    expect(g.room.offers).toEqual([])
  })
})

describe('auctions and fines', () => {
  it('keeps bids personal and gives everyone time to answer', () => {
    const g = setup()
    Object.assign(g.room.game!.players[0], { cash: -100, debt: 48000 })
    Object.assign(g.room.game!.players[1], { cash: 50000 })
    expect(g.act(1, { type: 'bankrupt' })).toBe('That is up to P0.')
    expect(g.act(0, { type: 'bankrupt' })).toBeNull()
    const boss = g.room.game!.auction!.auctioneer
    expect(g.act(0, { type: 'auctionLot', lot: 'hay' })).toMatch(/up to/)
    expect(g.act(boss, { type: 'auctionLot', lot: 'hay' })).toBeNull()
    const old = g.room.v - 1
    expect(g.say(2, { t: 'act', v: g.room.v, action: { type: 'bid', player: 1, amount: 11000 } })).toBe('That is up to P1.')
    expect(g.say(1, { t: 'act', v: old, action: { type: 'bid', player: 1, amount: 11000 } })).toBeNull()
    expect(g.act(boss, { type: 'sold' })).toMatch(/moment/)
    g.wait(5000)
    expect(g.act(boss, { type: 'sold' })).toBeNull()
    expect(g.room.game!.players[1].hay).toBe(20)
  })
  it('sets an audit fine only when every other farmer agrees on the amount', () => {
    const g = setup()
    g.room.game!.phase = 'resolve'
    g.room.game!.card = { kind: 'penalty', netAssets: 40000, max: 10000 }
    expect(g.say(0, { t: 'fine', amount: 0 })).toMatch(/other farmers/)
    expect(g.say(1, { t: 'fine', amount: 9000 })).toBeNull()
    expect(g.say(2, { t: 'fine', amount: 1000 })).toBeNull()
    expect(g.room.game!.players[0].cash).toBe(5000)
    expect(g.say(1, { t: 'fine', amount: 1000 })).toBeNull()
    expect(g.room.game!.players[0].cash).toBe(4000)
    expect(g.room.fine).toBeNull()
  })
})

it('the online table reaches the same rules engine', () => {
  const g = setup(2)
  const st = g.room.game!
  expect(reduce(st, { type: 'roll' }).phase).toBe('resolve')
  g.act(0, { type: 'roll' })
  expect(g.room.game!.players[0].pos).toBeGreaterThan(0)
})
