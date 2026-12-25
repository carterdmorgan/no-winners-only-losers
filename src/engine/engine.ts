// The whole game as a pure reducer: (state, action) => state.
// No UI, no Date, no Math.random. All randomness comes from state.rng, so a seed replays exactly.
import {
  ALL_LOTS, CHRISTMAS, CHRISTMAS_BONUS, COW_PRICE, CREDIT_LIMIT, CROP_HOLDING, EXPENSES, FATES, HARVEST_RATES,
  HOME_COW_LIMIT, JAN2, LOTS, NOTE, NOTE_CASH, RIDGES, SPACES, SPRING, WAGE, ZONES, isRidge, zoneAt,
  type Bill, type Crop, type Effect, type ExpenseCard, type FateId, type Lot, type Owns, type Ridge, type Zone,
} from './data'
import { CROPS, PLANTING_DAY, TERMS, YEARS_END } from '../names'

export interface Player {
  id: number
  name: string
  color: string
  cash: number
  debt: number
  pos: number
  year: number
  hay: number
  grain: number
  fruit: number
  /** Cows on the home farm only. Leased herds live in state.ridges. */
  cows: number
  tractor: number
  harvester: number
  options: Lot[]
  harvested: string[]
  times: Partial<Record<Crop, number>>
  /** No longer set, but games saved before July 4 became a wheat week may still carry a bonus here. */
  perAcre: Partial<Record<Crop, number>>
  garnished: boolean
  /** Christmases left before the calf-weight bonus runs out. */
  calfYears: number
  out: boolean
  history: number[]
}

export interface HarvestResult {
  zone: string
  crop: Crop
  roll: number
  qty: number
  chart: number
  check: number
  notes: string[]
  expense: { title: string; text: string; amount: number }
}

export type Card =
  | { kind: 'info'; eyebrow: string; title: string; text: string; amount?: number; tone: 'plain' | 'good' | 'bad'; option?: Lot }
  | { kind: 'harvest'; zoneId: string }
  | { kind: 'harvested'; result: HarvestResult }
  | { kind: 'estate' }
  | { kind: 'penalty'; netAssets: number; max: number }

export type Step =
  | { type: 'newYear'; bonus: boolean; wage: boolean }
  | { type: 'harvest' }
  | { type: 'space' }
  | { type: 'fate' }
  | { type: 'goto'; to: number; back: boolean; newYear: boolean }

export interface Auction {
  debtor: number
  auctioneer: number
  lot: Lot | null
  bid: number
  /** null means the bank holds the bid. */
  bidder: number | null
}

/** House rules, chosen before a game or changed during it. A rule that is off plays like the standard game. */
export interface Rules {
  /** Percent of your debt due as interest at every new year. 0 is off. */
  yearInterest: number
  /** Property loans cost the same as cash loans: $5,000 of debt for every $4,000 the bank puts in. */
  propertyFee: boolean
}
export const STANDARD_RULES: Rules = { yearInterest: 0, propertyFee: false }
export const MAX_INTEREST = 100
/** Rules from a player or an older save, with anything missing filled in, or null if they are not allowed. */
export function cleanRules(r: unknown): Rules | null {
  const { yearInterest, propertyFee } = { ...STANDARD_RULES, ...(r as Partial<Rules> | null | undefined) }
  const ok = Number.isInteger(yearInterest) && yearInterest >= 0 && yearInterest <= MAX_INTEREST && typeof propertyFee === 'boolean'
  return ok ? { yearInterest, propertyFee } : null
}
export const rulesOf = (st: { rules?: Rules }): Rules => ({ ...STANDARD_RULES, ...st.rules })

export interface State {
  version: 1
  seed: number
  rng: number
  goal: number
  /** Missing in games saved before there were house rules. */
  rules?: Rules
  players: Player[]
  ridges: Record<Ridge, number | null>
  current: number
  phase: 'roll' | 'resolve' | 'end' | 'over'
  queue: Step[]
  card: Card | null
  die: number | null
  rollId: number
  move: { id: number; player: number; from: number; steps: number } | null
  otb: Lot[]
  fates: FateId[]
  expenses: number[]
  auction: Auction | null
  auditBy: number | null
  winner: number | null
  ending: string
  log: { player: number | null; text: string }[]
}

export interface Bundle { cash: number; options: Lot[]; lots: Lot[] }

export type Action =
  | { type: 'roll' }
  | { type: 'continue' }
  | { type: 'harvest' }
  | { type: 'estate'; accept: boolean }
  | { type: 'penalty'; amount: number }
  | { type: 'buy'; option: Lot; down: number }
  | { type: 'repay'; amount: number }
  | { type: 'loan'; player: number; notes: number }
  | { type: 'trade'; a: number; b: number; give: Bundle; get: Bundle }
  | { type: 'callAudit' }
  | { type: 'endTurn' }
  | { type: 'bankrupt' }
  | { type: 'auctionLot'; lot: Lot }
  | { type: 'bid'; player: number; amount: number }
  | { type: 'sold' }
  | { type: 'timeUp' }
  | { type: 'rules'; rules: Rules }

export const usd = (n: number) => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US')
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const up100 = (n: number) => Math.ceil(n / 100 - 1e-9) * 100

// ---------- randomness ----------
function random(st: State): number {
  st.rng = (st.rng + 0x6d2b79f5) | 0
  let t = st.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const d6 = (st: State) => 1 + Math.floor(random(st) * 6)
function shuffle<T>(st: State, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random(st) * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function highRoller(st: State, ids: number[]): number {
  let pool = ids
  while (pool.length > 1) {
    const rolls = pool.map(() => d6(st))
    const best = Math.max(...rolls)
    pool = pool.filter((_, i) => rolls[i] === best)
  }
  return pool[0]
}

// ---------- queries ----------
export const leasedCows = (st: State, id: number) =>
  RIDGES.reduce((n, r) => n + (st.ridges[r] === id ? LOTS[r].qty : 0), 0)
export const totalCows = (st: State, p: Player) => p.cows + leasedCows(st, p.id)
export const acres = (p: Player) => p.hay + p.grain + p.fruit
/** Property at list price. A lease itself is worth nothing; its cows are. */
export const propertyValue = (st: State, p: Player) =>
  p.hay * 2000 + p.grain * 2000 + p.fruit * 5000 + totalCows(st, p) * COW_PRICE + (p.tractor + p.harvester) * 10_000
export const netAssets = (st: State, p: Player) => p.cash + propertyValue(st, p) - p.debt
export const creditLeft = (p: Player) => Math.max(0, CREDIT_LIMIT - p.debt)
export const notesAvailable = (p: Player) => Math.floor(creditLeft(p) / NOTE)
export const debtor = (st: State) => st.players.find(p => !p.out && p.cash < 0)
export const isWinter = (pos: number) => pos >= CHRISTMAS && pos <= SPRING
export const quantity = (st: State, p: Player, crop: Crop) => {
  const h = CROP_HOLDING[crop]
  return h === 'livestock' ? totalCows(st, p) : p[h]
}
export function lotCount(st: State, p: Player, lot: Lot): number {
  if (isRidge(lot)) return st.ridges[lot] === p.id ? 1 : 0
  return Math.floor(p[lot] / LOTS[lot].qty)
}
export const ownedLots = (st: State, p: Player) => ALL_LOTS.filter(l => lotCount(st, p, l) > 0)
const idle = (st: State) => (st.phase === 'roll' || st.phase === 'end') && !st.card && !st.auction && !debtor(st)

export function harvestValue(crop: Crop, qty: number, roll: number): number {
  const { per, rates } = HARVEST_RATES[CROP_HOLDING[crop]]
  return up100((rates[roll - 1] * qty) / per)
}

/** Why this option cannot be bought right now, or null if it can. */
export function buyBlock(st: State, p: Player, lot: Lot): string | null {
  if (!isWinter(p.pos)) return `Buying is only open from ${YEARS_END} through ${PLANTING_DAY}.`
  if (isRidge(lot) && st.ridges[lot] !== null) return `${st.players[st.ridges[lot]!].name} already holds this lease.`
  if (lot === 'cows' && p.cows + 10 > HOME_COW_LIMIT) return 'The home farm only holds 20 cows. Lease a ridge for more.'
  const min = minDown(p, lot, st.rules)
  if (p.cash < min) return `You need ${usd(min)} in cash.`
  return null
}
/** At least 20% down, and more when the remaining credit cannot cover the rest. */
export function minDown(p: Player, lot: Lot, rules?: Rules) {
  const { price } = LOTS[lot], credit = creditLeft(p)
  return Math.max(price * 0.2, price - (rules?.propertyFee ? Math.floor((credit * NOTE_CASH) / NOTE) : credit))
}
/** What the buyer ends up owing when the bank covers `amount` of the price. */
export const propertyDebt = (amount: number, rules?: Rules) => (rules?.propertyFee ? Math.ceil((amount * NOTE) / NOTE_CASH) : amount)

export function bidBlock(st: State, p: Player, amount: number): string | null {
  const a = st.auction
  if (!a || !a.lot) return 'No lot is up.'
  if (p.out || p.id === a.debtor || p.cash < 0) return 'Cannot bid.'
  if (a.lot === 'cows' && p.cows + 10 > HOME_COW_LIMIT) return 'No room for more cows.'
  if (a.bidder === null ? amount < a.bid : amount <= a.bid) return 'Bid is too low.'
  if (p.cash < amount) return 'Not enough cash.'
  return null
}

/** Deals wait for cards and auctions, and while someone is short of cash only they can deal. */
export function tradeOpen(st: State, a: number, b: number): boolean {
  const owing = debtor(st)
  return owing ? !st.card && !st.auction && (a === owing.id || b === owing.id) : idle(st)
}

/** Why this trade is not allowed, or null if it is. */
export function tradeBlock(st: State, t: Extract<Action, { type: 'trade' }>): string | null {
  const a = st.players[t.a], b = st.players[t.b]
  if (!a || !b || a === b || a.out || b.out) return 'Pick two players.'
  const size = (x: Bundle) => x.cash + x.options.length + x.lots.length
  if (size(t.give) + size(t.get) === 0) return 'Nothing is being traded yet.'
  for (const [p, x] of [[a, t.give], [b, t.get]] as const) {
    if (!Number.isInteger(x.cash) || x.cash < 0 || x.cash > Math.max(0, p.cash)) return `${p.name} does not have that much cash.`
    for (const l of ALL_LOTS) {
      if (x.lots.filter(y => y === l).length > lotCount(st, p, l)) return `${p.name} does not own that much ${LOTS[l].name}.`
      if (x.options.filter(y => y === l).length > p.options.filter(y => y === l).length) return `${p.name} does not hold that option.`
    }
  }
  const herd = (x: Bundle) => x.lots.filter(l => l === 'cows').length * 10
  if (a.cows - herd(t.give) + herd(t.get) > HOME_COW_LIMIT || b.cows - herd(t.get) + herd(t.give) > HOME_COW_LIMIT)
    return 'A home farm only holds 20 cows.'
  return null
}

// ---------- mutation helpers (always on a private copy) ----------
const say = (st: State, player: number | null, text: string) => {
  st.log.unshift({ player, text })
  if (st.log.length > 200) st.log.pop()
}
const owns = (st: State, p: Player, what: Owns) =>
  what === 'cows' ? totalCows(st, p) > 0 : p[what] > 0

/** Hire costs go to neighbors who own the machine, split evenly, otherwise to the bank. */
function payHire(st: State, p: Player, amount: number, machine: 'tractor' | 'harvester'): number {
  if (p[machine] > 0) return 0
  p.cash -= amount
  const owners = st.players.filter(o => !o.out && o.id !== p.id && o[machine] > 0)
  owners.forEach(o => { o.cash += Math.floor(amount / owners.length) })
  if (owners.length) say(st, p.id, `paid ${usd(amount)} hire to ${owners.map(o => o.name).join(' and ')}`)
  return amount
}
const interest = (p: Player, percent = 10) => Math.round((p.debt * percent) / 100)

function payBill(st: State, p: Player, bill: Bill): number {
  let due = 0
  switch (bill.type) {
    case 'flat': due = bill.amount; break
    case 'perAcre': due = bill.amount * (bill.of === 'all' ? acres(p) : p.grain); break
    case 'interest': due = interest(p); break
    case 'ifCows': due = totalCows(st, p) ? bill.amount : 0; break
    case 'perCow': due = bill.amount * totalCows(st, p); break
    case 'unlessOwns': return payHire(st, p, bill.amount, bill.machine)
  }
  p.cash -= due
  return due
}

function moveTo(st: State, p: Player, to: number, back: boolean) {
  const n = SPACES.length
  const steps = back ? -((p.pos - to + n) % n) : (to - p.pos + n) % n
  st.move = { id: (st.move?.id ?? 0) + 1, player: p.id, from: p.pos, steps }
  p.pos = to
}
const landing = (): Step[] => [{ type: 'harvest' }, { type: 'space' }]

function drawOption(st: State, p: Player): Lot | null {
  const lot = st.otb.shift()
  if (!lot) return null
  p.options.push(lot)
  return lot
}

export function giveLot(st: State, p: Player, lot: Lot, sign: 1 | -1) {
  if (isRidge(lot)) st.ridges[lot] = sign === 1 ? p.id : null
  else p[lot] += sign * LOTS[lot].qty
}

function finish(st: State, winner: number, ending: string) {
  st.phase = 'over'
  st.winner = winner
  st.ending = ending
  st.card = null
  st.queue = []
  st.auction = null
  st.players.forEach(p => p.history.push(p.out ? 0 : netAssets(st, p)))
  say(st, winner, 'wins the game')
}
const leader = (st: State) =>
  st.players.filter(p => !p.out).reduce((a, b) => (netAssets(st, b) > netAssets(st, a) ? b : a))

function nextPlayer(st: State) {
  const n = st.players.length
  do st.current = (st.current + 1) % n
  while (st.players[st.current].out)
  st.phase = 'roll'
  st.queue = []
  st.card = null
}

// ---------- step resolution ----------
/** Runs queued steps until one needs a player to look at a card or settle a debt. */
function advance(st: State) {
  while (st.phase === 'resolve' && !st.card && !st.auction && !debtor(st)) {
    const step = st.queue.shift()
    if (!step) { st.phase = 'end'; return }
    runStep(st, st.players[st.current], step)
  }
}

function runStep(st: State, p: Player, step: Step) {
  switch (step.type) {
    case 'newYear': return newYear(st, p, step.bonus, step.wage)
    case 'harvest': {
      const zone = zoneAt(p.pos)
      if (zone && !p.harvested.includes(zone.id) && quantity(st, p, zone.crop) > 0) st.card = { kind: 'harvest', zoneId: zone.id }
      return
    }
    case 'space': return landOn(st, p)
    case 'fate': return drawFate(st, p)
    case 'goto':
      moveTo(st, p, step.to, step.back)
      st.queue.unshift(...landing())
      if (step.newYear) st.queue.unshift({ type: 'newYear', bonus: false, wage: true })
      return
  }
}

function newYear(st: State, p: Player, bonus: boolean, wage: boolean) {
  const pay = (wage ? WAGE : 0) + (bonus ? CHRISTMAS_BONUS : 0)
  p.year += 1
  p.cash += pay
  p.harvested = []
  p.times = {}
  p.perAcre = {}
  p.garnished = false
  p.calfYears = Math.max(0, p.calfYears - 1)
  say(st, p.id, `finished year ${p.year - 1} and collected ${usd(pay)}`)
  // Due before an audit, so the books are settled when they are checked.
  const percent = st.rules?.yearInterest ?? 0, due = interest(p, percent)
  if (due) {
    p.cash -= due
    say(st, p.id, `paid ${usd(due)} in yearly interest`)
  }
  if (st.auditBy === p.id) {
    st.auditBy = null
    const net = netAssets(st, p)
    if (net >= st.goal) {
      const best = leader(st)
      finish(st, best.id, best.id === p.id
        ? `${p.name} called the audit and proved it.`
        : `${p.name} called the audit and passed, but ${best.name} was worth more.`)
      return
    }
    say(st, p.id, `failed the audit at ${usd(net)}`)
    st.card = { kind: 'penalty', netAssets: net, max: Math.max(0, Math.floor((net * 0.25) / 100) * 100) }
    return
  }
  st.card = {
    kind: 'info', eyebrow: bonus ? YEARS_END : 'A new year', tone: pay >= due ? 'good' : 'bad', amount: pay - due,
    title: due ? 'Wage and interest' : bonus ? 'Wage and bonus' : 'Your year’s wage',
    text: (bonus ? 'Your job in town pays $5,000, plus a $1,000 holiday bonus.' : 'Your job in town pays $5,000.')
      + (due ? ` ${capital(TERMS.bank)} takes ${percent}% interest on ${usd(p.debt)} of debt: ${usd(due)}.` : ''),
  }
}

function landOn(st: State, p: Player) {
  const sp = SPACES[p.pos]
  if (p.pos === CHRISTMAS) return
  const e = sp.effect
  const card = (title: string, amount?: number, tone: 'plain' | 'good' | 'bad' = 'plain') => {
    st.card = { kind: 'info', eyebrow: sp.name, title, text: sp.text, amount, tone }
  }
  if (!e) return card('Nothing more to do')
  switch (e.type) {
    case 'cash': return landCash(st, p, e, card)
    case 'interest': {
      const due = interest(p)
      p.cash -= due
      say(st, p.id, `paid ${usd(due)} interest`)
      return card(due ? 'Interest due' : 'No interest due', due ? -due : undefined, due ? 'bad' : 'plain')
    }
    case 'yearDouble':
      p.times[e.crop] = (p.times[e.crop] ?? 1) * 2
      say(st, p.id, `doubled ${CROPS[e.crop]} for the year`)
      return card(`${capital(CROPS[e.crop])} is doubled`, undefined, 'good')
    case 'draw':
      if (e.deck === 'fate') {
        card(`Draw a ${TERMS.luck} card`)
        st.queue.unshift({ type: 'fate' })
        return
      } else {
        const lot = drawOption(st, p)
        say(st, p.id, lot ? `drew an option on ${LOTS[lot].name}` : 'found the option deck empty')
        st.card = {
          kind: 'info', eyebrow: sp.name, title: lot ? TERMS.option : 'No options left',
          text: sp.text, tone: 'plain', option: lot ?? undefined,
        }
        return
      }
    case 'goto':
      if (e.if && !owns(st, p, e.if)) return card('No tractor, so you stay put')
      card(`Go to ${SPACES[e.to].name}`)
      st.queue.unshift({ type: 'goto', to: e.to, back: e.to < p.pos && !e.newYear, newYear: !!e.newYear })
      return
  }
}
function landCash(
  st: State, p: Player, e: Extract<Effect, { type: 'cash' }>,
  card: (t: string, amount?: number, tone?: 'plain' | 'good' | 'bad') => void,
) {
  if (e.if && !owns(st, p, e.if)) return card('Does not apply to you')
  p.cash += e.amount
  say(st, p.id, e.amount > 0 ? `collected ${usd(e.amount)}` : `paid ${usd(-e.amount)}`)
  card(e.amount > 0 ? 'Collect' : 'Pay', e.amount, e.amount > 0 ? 'good' : 'bad')
}

function drawFate(st: State, p: Player) {
  const id = st.fates.shift()!
  st.fates.push(id)
  const f = FATES[id]
  const before = p.cash
  let extra = ''
  say(st, p.id, `drew ${TERMS.luck}: ${f.title}`)
  switch (id) {
    case 'rates': p.cash -= interest(p); break
    case 'irs': p.garnished = true; break
    case 'ash': {
      p.cash += 500 * p.hay
      const hit: string[] = []
      for (const o of st.players) {
        if (o.out || o.id === p.id) continue
        if (d6(st) <= 3) { o.cash -= 100 * acres(o); hit.push(`${o.name} pays ${usd(100 * acres(o))}`) }
      }
      extra = hit.length ? ` ${hit.join(', ')}.` : ' Everyone else was lucky.'
      break
    }
    case 'cutworms': p.cash -= 300 * p.fruit; break
    case 'estate': st.card = { kind: 'estate' }; return
    case 'horses': p.cash += 100 * p.hay; break
    case 'hireTractor': payHire(st, p, 3000, 'tractor'); break
    case 'embargo': payHire(st, p, 2500, 'harvester'); break
    case 'pcb': extra = ` You lose ${p.cows} cows.`; p.cows = 0; break
    case 'calves': if (totalCows(st, p)) p.cash += 2000; break
    case 'maggot': p.cash -= 500 * p.fruit; break
    case 'drought':
      // The same year starts over, so its harvests open up again.
      p.harvested = []
      st.queue = [{ type: 'goto', to: JAN2, back: true, newYear: false }]
      break
    case 'oil': p.cash += 100 * acres(p); break
    case 'export': p.cash += 2000; break
    case 'weeds': p.times.wheat = (p.times.wheat ?? 1) * 0.5; break
    case 'strike': p.cash -= 1000 * p.fruit; break
    case 'cherryPanic': p.times.cherries = (p.times.cherries ?? 1) * 0.5; break
    case 'disaster': p.cash += 100 * p.grain; break
    case 'taxes': p.cash -= 7000; break
    case 'coop': p.cash += 1000; break
    case 'hireOut':
      if (p.harvester > 0) for (const o of st.players)
        if (!o.out && o.id !== p.id && !o.harvester) { o.cash -= 2000; p.cash += 2000 }
      break
    case 'weights': p.calfYears = 3; break
  }
  const change = p.cash - before
  st.card = {
    kind: 'info', eyebrow: TERMS.luck, title: f.title, text: f.text + extra,
    amount: change || undefined, tone: f.good ? 'good' : 'bad',
  }
}

/** Every modifier that will act on a harvest taken right now. */
export function harvestModifiers(p: Player, zone: Zone): { times: number; perAcre: number; notes: string[] } {
  const c = SPACES[p.pos].check
  const here = c && c.crop === zone.crop ? c : undefined
  const notes: string[] = []
  const year = p.times[zone.crop] ?? 1
  if (year !== 1) notes.push(`×${year} for the year`)
  if (here?.times) notes.push(`×${here.times} on this space`)
  const bonus = zone.crop === 'livestock' && p.calfYears > 0 ? 1.5 : 1
  if (bonus !== 1) notes.push('×1.5 for calf weights')
  const perAcre = (p.perAcre[zone.crop] ?? 0) + (here?.perAcre ?? 0)
  if (perAcre) notes.push(`${perAcre > 0 ? '+' : ''}${usd(perAcre)} per acre`)
  return { times: year * (here?.times ?? 1) * bonus, perAcre, notes }
}

function harvest(st: State, p: Player, zone: Zone) {
  const qty = quantity(st, p, zone.crop)
  const roll = d6(st)
  st.die = roll
  st.rollId++
  const chart = harvestValue(zone.crop, qty, roll)
  const mod = harvestModifiers(p, zone)
  let check = Math.max(0, up100(chart * mod.times) + mod.perAcre * qty)
  if (p.garnished) { check = 0; mod.notes.push(`Garnished by ${TERMS.taxOffice}`) }
  // The bill comes first in the rules; netting the two has the same result.
  const i = st.expenses.shift()!
  st.expenses.push(i)
  const e: ExpenseCard = EXPENSES[i]
  const due = payBill(st, p, e.bill)
  p.cash += check
  p.harvested.push(zone.id)
  say(st, p.id, `harvested ${CROPS[zone.crop]}: rolled ${roll}, ${usd(check)} less ${usd(due)} (${e.title.toLowerCase()})`)
  st.card = {
    kind: 'harvested',
    result: { zone: zone.name, crop: zone.crop, roll, qty, chart, check, notes: mod.notes, expense: { title: e.title, text: e.text, amount: due } },
  }
}

// ---------- bankruptcy ----------
function closeAuctionIfDone(st: State) {
  const a = st.auction!
  const p = st.players[a.debtor]
  const hasProperty = ownedLots(st, p).length > 0
  if (p.cash - p.debt >= 5000 && hasProperty) {
    p.cash -= p.debt
    p.debt = 0
    st.auction = null
    say(st, p.id, 'cleared every debt and keeps farming')
    return
  }
  if (hasProperty) return
  // Nothing productive left: out of the game.
  st.auction = null
  p.out = true
  p.cash = 0
  p.debt = 0
  st.otb.push(...p.options)
  p.options = []
  if (st.auditBy === p.id) st.auditBy = null
  say(st, p.id, 'lost the farm and is out of the game')
  const left = st.players.filter(x => !x.out)
  if (left.length === 1) return finish(st, left[0].id, `${left[0].name} is the last farmer standing.`)
  if (st.current === p.id) nextPlayer(st)
}

// ---------- public API ----------
export interface NewPlayer { name: string; color: string }

export function newGame(players: NewPlayer[], seed: number, goal = 250_000, rules = STANDARD_RULES): State {
  const st: State = {
    version: 1, seed, rng: seed | 0, goal, rules,
    players: players.map((p, id) => ({
      id, ...p, cash: 5000, debt: 5000, pos: 0, year: 1, hay: 10, grain: 10, fruit: 0, cows: 0, tractor: 0, harvester: 0,
      options: [], harvested: [], times: {}, perAcre: {}, garnished: false, calfYears: 0, out: false, history: [40_000],
    })),
    ridges: { juniper: null, coyote: null, highmeadow: null, longbutte: null },
    current: 0, phase: 'roll', queue: [], card: null, die: null, rollId: 0, move: null,
    otb: ALL_LOTS.flatMap(l => Array<Lot>(LOTS[l].copies).fill(l)),
    fates: (Object.keys(FATES) as FateId[]).flatMap(f => Array<FateId>(FATES[f].copies).fill(f)),
    expenses: EXPENSES.flatMap((e, i) => Array<number>(e.copies).fill(i)),
    auction: null, auditBy: null, winner: null, ending: '', log: [],
  }
  shuffle(st, st.otb)
  shuffle(st, st.fates)
  shuffle(st, st.expenses)
  for (const p of st.players) { drawOption(st, p); drawOption(st, p) }
  st.current = highRoller(st, st.players.map(p => p.id))
  say(st, st.current, 'rolled highest and goes first')
  return st
}

/** Applies an action. An action that is not legal right now returns the same state object. */
export function reduce(prev: State, a: Action): State {
  if (prev.phase === 'over') return prev
  const st = structuredClone(prev)
  return apply(st, a) ? st : prev
}

function apply(st: State, a: Action): boolean {
  const p = st.players[st.current]
  switch (a.type) {
    case 'roll': {
      if (st.phase !== 'roll' || !idle(st)) return false
      const roll = d6(st)
      st.die = roll
      st.rollId++
      const target = p.pos + roll
      const crossed = target >= SPACES.length
      moveTo(st, p, target % SPACES.length, false)
      say(st, p.id, `rolled ${roll} to ${SPACES[p.pos].name}`)
      st.phase = 'resolve'
      st.queue = [...(crossed ? [{ type: 'newYear', bonus: p.pos === CHRISTMAS, wage: true } as Step] : []), ...landing()]
      advance(st)
      return true
    }
    case 'continue':
      if (!st.card || (st.card.kind !== 'info' && st.card.kind !== 'harvested')) return false
      st.card = null
      advance(st)
      return true
    case 'harvest': {
      const c = st.card
      if (c?.kind !== 'harvest') return false
      harvest(st, p, ZONES.find(z => z.id === c.zoneId)!)
      return true
    }
    case 'estate':
      if (st.card?.kind !== 'estate' || (a.accept && p.cash < 10_000)) return false
      if (a.accept) { p.cash -= 10_000; p.hay += 10; say(st, p.id, 'inherited 10 acres of hay') }
      st.card = null
      advance(st)
      return true
    case 'penalty':
      if (st.card?.kind !== 'penalty' || !Number.isInteger(a.amount) || a.amount < 0 || a.amount > st.card.max) return false
      p.cash -= a.amount
      say(st, p.id, `paid a ${usd(a.amount)} audit penalty`)
      st.card = null
      advance(st)
      return true
    case 'buy': {
      if (!idle(st) || !p.options.includes(a.option) || buyBlock(st, p, a.option)) return false
      const price = LOTS[a.option].price
      if (!Number.isInteger(a.down) || a.down < minDown(p, a.option, st.rules) || a.down > Math.min(price, p.cash)) return false
      p.cash -= a.down
      p.debt += propertyDebt(price - a.down, st.rules)
      p.options.splice(p.options.indexOf(a.option), 1)
      st.otb.push(a.option)
      giveLot(st, p, a.option, 1)
      say(st, p.id, `bought ${LOTS[a.option].name} with ${usd(a.down)} down`)
      return true
    }
    case 'repay':
      if (!idle(st) || !Number.isInteger(a.amount) || a.amount <= 0 || a.amount > Math.min(p.cash, p.debt)) return false
      p.cash -= a.amount
      p.debt -= a.amount
      say(st, p.id, `repaid ${usd(a.amount)}`)
      return true
    case 'loan': {
      const who = st.players[a.player]
      const owing = debtor(st)
      const mayBorrow = owing ? who === owing && !st.card : who === p && (idle(st) || st.card?.kind === 'estate')
      if (!who || !mayBorrow || st.auction || !Number.isInteger(a.notes) || a.notes < 1 || a.notes > notesAvailable(who)) return false
      who.cash += a.notes * NOTE_CASH
      who.debt += a.notes * NOTE
      say(st, who.id, `borrowed ${usd(a.notes * NOTE)} and received ${usd(a.notes * NOTE_CASH)}`)
      advance(st)
      return true
    }
    case 'trade': {
      if (!tradeOpen(st, a.a, a.b) || tradeBlock(st, a)) return false
      const A = st.players[a.a], B = st.players[a.b]
      const hand = (from: Player, to: Player, x: Bundle) => {
        from.cash -= x.cash
        to.cash += x.cash
        x.lots.forEach(l => { giveLot(st, from, l, -1); giveLot(st, to, l, 1) })
        x.options.forEach(o => { from.options.splice(from.options.indexOf(o), 1); to.options.push(o) })
      }
      hand(A, B, a.give)
      hand(B, A, a.get)
      say(st, A.id, `made a deal with ${B.name}`)
      advance(st)
      return true
    }
    case 'callAudit':
      if (!idle(st) || st.auditBy !== null) return false
      st.auditBy = p.id
      say(st, p.id, 'called for an audit at ' + YEARS_END)
      return true
    case 'endTurn':
      if (st.phase !== 'end' || !idle(st)) return false
      p.history.push(netAssets(st, p))
      nextPlayer(st)
      return true
    case 'bankrupt': {
      const who = debtor(st)
      if (!who || st.card || st.auction || notesAvailable(who) > 0) return false
      const others = st.players.filter(o => !o.out && o !== who).map(o => o.id)
      st.auction = { debtor: who.id, auctioneer: highRoller(st, others), lot: null, bid: 0, bidder: null }
      say(st, who.id, 'is bankrupt, and an auction begins')
      closeAuctionIfDone(st)
      if (!st.auction) advance(st)
      return true
    }
    case 'auctionLot': {
      const au = st.auction
      if (!au || au.lot || lotCount(st, st.players[au.debtor], a.lot) < 1) return false
      au.lot = a.lot
      au.bid = LOTS[a.lot].price / 2
      au.bidder = null
      return true
    }
    case 'bid': {
      const who = st.players[a.player]
      if (!who || !Number.isInteger(a.amount) || bidBlock(st, who, a.amount)) return false
      st.auction!.bid = a.amount
      st.auction!.bidder = who.id
      return true
    }
    case 'sold': {
      const au = st.auction
      if (!au?.lot) return false
      const seller = st.players[au.debtor]
      const buyer = au.bidder === null ? null : st.players[au.bidder]
      giveLot(st, seller, au.lot, -1)
      seller.cash += au.bid
      if (buyer) { buyer.cash -= au.bid; giveLot(st, buyer, au.lot, 1) }
      say(st, seller.id, `sold ${LOTS[au.lot].name} to ${buyer?.name ?? TERMS.bank} for ${usd(au.bid)}`)
      au.lot = null
      au.bidder = null
      au.bid = 0
      closeAuctionIfDone(st)
      if (!st.auction) advance(st)
      return true
    }
    case 'rules': {
      const was = rulesOf(st), now = cleanRules(a.rules)
      if (!now) return false
      const changes: string[] = []
      if (now.yearInterest !== was.yearInterest) changes.push(`yearly interest is ${now.yearInterest ? `now ${now.yearInterest}%` : 'off'}`)
      if (now.propertyFee !== was.propertyFee) changes.push(`property loans ${now.propertyFee ? 'now cost the same as cash loans' : 'have no fee'}`)
      if (!changes.length) return false
      st.rules = now
      say(st, null, `House rules changed: ${changes.join(', and ')}`)
      return true
    }
    case 'timeUp': {
      if (!idle(st)) return false
      const best = leader(st)
      finish(st, best.id, 'Time is up. The highest net assets win.')
      return true
    }
  }
}
