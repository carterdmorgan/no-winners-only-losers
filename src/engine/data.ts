// Board, cards and prices: the mechanics. All wording lives in ../names.ts.
import { BILLS, LUCK_CARDS, PROPERTY, SEASONS, WEEKS } from '../names'

export type Crop = 'hay' | 'cherries' | 'wheat' | 'livestock' | 'apples' | 'corn'
export type Ridge = 'juniper' | 'coyote' | 'highmeadow' | 'longbutte'
export type Lot = 'hay' | 'grain' | 'fruit' | 'cows' | 'tractor' | 'harvester' | Ridge

export const RIDGES: Ridge[] = ['juniper', 'coyote', 'highmeadow', 'longbutte']
export const COW_PRICE = 500
export const HOME_COW_LIMIT = 20
export const CREDIT_LIMIT = 50_000
export const NOTE = 5_000
export const NOTE_CASH = 4_000
export const WAGE = 5_000
export const CHRISTMAS_BONUS = 1_000

export interface LotInfo {
  name: string
  /** What one Option to Buy card (or one auction lot) delivers. */
  qty: number
  unit: string
  price: number
  copies: number
  detail: string
}

export const LOTS: Record<Lot, LotInfo> = {
  hay: { ...PROPERTY.hay, qty: 10, unit: 'acres', price: 20_000, copies: 5 },
  grain: { ...PROPERTY.grain, qty: 10, unit: 'acres', price: 20_000, copies: 5 },
  fruit: { ...PROPERTY.fruit, qty: 5, unit: 'acres', price: 25_000, copies: 6 },
  cows: { ...PROPERTY.cows, qty: 10, unit: 'cows', price: 5_000, copies: 6 },
  tractor: { ...PROPERTY.tractor, qty: 1, unit: '', price: 10_000, copies: 3 },
  harvester: { ...PROPERTY.harvester, qty: 1, unit: '', price: 10_000, copies: 3 },
  juniper: { ...PROPERTY.juniper, qty: 20, unit: 'cows', price: 20_000, copies: 3 },
  coyote: { ...PROPERTY.coyote, qty: 30, unit: 'cows', price: 30_000, copies: 3 },
  highmeadow: { ...PROPERTY.highmeadow, qty: 40, unit: 'cows', price: 40_000, copies: 3 },
  longbutte: { ...PROPERTY.longbutte, qty: 50, unit: 'cows', price: 50_000, copies: 3 },
}
export const ALL_LOTS = Object.keys(LOTS) as Lot[]
export const isRidge = (l: Lot): l is Ridge => (RIDGES as Lot[]).includes(l)

/** Payout per chart unit for rolls 1-6. Results round up to $100, which reproduces the printed chart. */
export const HARVEST_RATES = {
  hay: { per: 10, rates: [400, 600, 1000, 1500, 2200, 3000] },
  grain: { per: 10, rates: [750, 1500, 2500, 3750, 5250, 7000] },
  fruit: { per: 5, rates: [2000, 3500, 6000, 9000, 13000, 17500] },
  livestock: { per: 10, rates: [1400, 2000, 2800, 3800, 5000, 7500] },
}
export type Holding = keyof typeof HARVEST_RATES
export const CROP_HOLDING: Record<Crop, Holding> = {
  hay: 'hay', cherries: 'fruit', apples: 'fruit', wheat: 'grain', corn: 'grain', livestock: 'livestock',
}

export interface Zone { id: string; name: string; crop: Crop; from: number; to: number }
/** from/to are board indexes, inclusive (0 = Year’s End). */
export const ZONES: Zone[] = [
  { id: 'hay1', name: SEASONS.hay1, crop: 'hay', from: 19, to: 22 },
  { id: 'cherries', name: SEASONS.cherries, crop: 'cherries', from: 23, to: 25 },
  { id: 'hay2', name: SEASONS.hay2, crop: 'hay', from: 26, to: 28 },
  { id: 'wheat', name: SEASONS.wheat, crop: 'wheat', from: 29, to: 33 },
  { id: 'hay3', name: SEASONS.hay3, crop: 'hay', from: 34, to: 35 },
  { id: 'livestock', name: SEASONS.livestock, crop: 'livestock', from: 36, to: 39 },
  { id: 'hay4', name: SEASONS.hay4, crop: 'hay', from: 40, to: 41 },
  { id: 'apples', name: SEASONS.apples, crop: 'apples', from: 42, to: 45 },
  { id: 'corn', name: SEASONS.corn, crop: 'corn', from: 46, to: 48 },
]
export const zoneAt = (pos: number) => ZONES.find(z => pos >= z.from && pos <= z.to)

export type Owns = 'cows' | 'fruit' | 'harvester' | 'tractor'
export type Effect =
  | { type: 'cash'; amount: number; if?: Owns }
  | { type: 'interest' }
  | { type: 'draw'; deck: 'otb' | 'fate' }
  | { type: 'yearDouble'; crop: Crop }
  | { type: 'goto'; to: number; newYear?: boolean; if?: Owns }

export interface Space {
  id: string
  name: string
  short: string
  text: string
  effect?: Effect
  /** Applies only to a harvest check taken on this very landing. */
  check?: { crop: Crop; times?: number; perAcre?: number }
}

export const CHRISTMAS = 0, JAN2 = 2, FEB4 = 8, SPRING = 14, JULY4 = 25, MOON = 37, NOV3 = 45

const s = (id: keyof typeof WEEKS, effect?: Effect, check?: Space['check']): Space => ({ id, ...WEEKS[id], effect, check })
const cash = (amount: number, cond?: Owns): Effect => ({ type: 'cash', amount, if: cond })
const otb: Effect = { type: 'draw', deck: 'otb' }
const fate: Effect = { type: 'draw', deck: 'fate' }

export const SPACES: Space[] = [
  s('yearsEnd'),
  s('jan1', { type: 'interest' }),
  s('jan2', otb),
  s('jan3', cash(-500, 'cows')),
  s('jan4', { type: 'yearDouble', crop: 'hay' }),
  s('feb1', cash(1000)),
  s('feb2', fate),
  s('feb3', { type: 'goto', to: SPRING }),
  s('feb4', otb),
  s('mar1', cash(-2000)),
  s('mar2', cash(-500)),
  s('mar3', { type: 'goto', to: JAN2 }),
  s('mar4', cash(-2000, 'fruit')),
  s('apr1', otb),
  s('plantingDay', { type: 'yearDouble', crop: 'corn' }),
  s('apr2', cash(-500)),
  s('apr3', cash(-1000)),
  s('may1', cash(500)),
  s('may2', cash(-500)),
  s('may3', cash(1000)),
  s('may4', otb),
  s('jun1', undefined, { crop: 'hay', times: 0.5 }),
  s('jun2', cash(500)),
  s('jun3', undefined, { crop: 'cherries', times: 0.5 }),
  s('jun4', fate),
  s('midsummer'),
  s('jul1', undefined, { crop: 'hay', times: 2 }),
  s('jul2', otb),
  s('jul3', { type: 'goto', to: MOON }),
  s('jul4', undefined, { crop: 'wheat', perAcre: 50 }),
  s('aug1', { type: 'goto', to: FEB4, newYear: true }),
  s('aug2', cash(1000, 'harvester')),
  s('aug3', cash(500)),
  s('aug4', undefined, { crop: 'wheat', perAcre: -50 }),
  s('sep1', { type: 'goto', to: NOV3, if: 'tractor' }),
  s('sep2', otb),
  s('sep3', undefined, { crop: 'livestock', times: 0.5 }),
  s('lanternSupper', cash(500)),
  s('sep4', cash(-2000, 'fruit')),
  s('oct1', cash(500)),
  s('oct2', fate),
  s('oct3', otb),
  s('oct4', fate),
  s('nov1', otb),
  s('nov2', cash(500)),
  s('nov3', cash(1000)),
  s('nov4', cash(-1000, 'fruit')),
  s('dec1', cash(500)),
  s('dec2', fate),
]

export type Bill =
  | { type: 'flat'; amount: number }
  | { type: 'perAcre'; amount: number; of: 'all' | 'grain' }
  | { type: 'interest' }
  | { type: 'unlessOwns'; amount: number; machine: 'tractor' | 'harvester' }
  | { type: 'ifCows'; amount: number }
  | { type: 'perCow'; amount: number }

export interface ExpenseCard { title: string; text: string; bill: Bill; copies: number }
export const EXPENSES: ExpenseCard[] = [
  { ...BILLS.belt, bill: { type: 'flat', amount: 500 }, copies: 2 },
  { ...BILLS.mechanic, bill: { type: 'flat', amount: 1000 }, copies: 2 },
  { ...BILLS.hardware, bill: { type: 'flat', amount: 500 }, copies: 2 },
  { ...BILLS.diesel, bill: { type: 'flat', amount: 1000 }, copies: 2 },
  { ...BILLS.soil, bill: { type: 'perAcre', amount: 100, of: 'all' }, copies: 2 },
  { ...BILLS.seed, bill: { type: 'flat', amount: 3000 }, copies: 2 },
  { ...BILLS.interest, bill: { type: 'interest' }, copies: 2 },
  { ...BILLS.rentTractor, bill: { type: 'unlessOwns', amount: 2000, machine: 'tractor' }, copies: 2 },
  { ...BILLS.rentHarvester, bill: { type: 'unlessOwns', amount: 2000, machine: 'harvester' }, copies: 2 },
  { ...BILLS.propertyTax, bill: { type: 'flat', amount: 1500 }, copies: 1 },
  { ...BILLS.insurance, bill: { type: 'flat', amount: 1500 }, copies: 1 },
  { ...BILLS.water, bill: { type: 'flat', amount: 500 }, copies: 1 },
  { ...BILLS.pests, bill: { type: 'perAcre', amount: 100, of: 'grain' }, copies: 1 },
  { ...BILLS.vet, bill: { type: 'ifCows', amount: 500 }, copies: 1 },
  { ...BILLS.feed, bill: { type: 'perCow', amount: 500 }, copies: 1 },
]

export type FateId =
  | 'rates' | 'irs' | 'ash' | 'cutworms' | 'estate' | 'horses' | 'hireTractor' | 'embargo' | 'pcb' | 'calves'
  | 'maggot' | 'drought' | 'oil' | 'export' | 'weeds' | 'strike' | 'cherryPanic' | 'disaster' | 'taxes' | 'coop'
  | 'hireOut' | 'weights'
export const FATES: Record<FateId, { title: string; text: string; good: boolean; copies: number }> = {
  rates: { ...LUCK_CARDS.rates, good: false, copies: 1 },
  irs: { ...LUCK_CARDS.irs, good: false, copies: 1 },
  ash: { ...LUCK_CARDS.ash, good: true, copies: 1 },
  cutworms: { ...LUCK_CARDS.cutworms, good: false, copies: 1 },
  estate: { ...LUCK_CARDS.estate, good: true, copies: 1 },
  horses: { ...LUCK_CARDS.horses, good: true, copies: 1 },
  hireTractor: { ...LUCK_CARDS.hireTractor, good: false, copies: 2 },
  embargo: { ...LUCK_CARDS.embargo, good: false, copies: 1 },
  pcb: { ...LUCK_CARDS.pcb, good: false, copies: 1 },
  calves: { ...LUCK_CARDS.calves, good: true, copies: 1 },
  maggot: { ...LUCK_CARDS.maggot, good: false, copies: 1 },
  drought: { ...LUCK_CARDS.drought, good: false, copies: 1 },
  oil: { ...LUCK_CARDS.oil, good: true, copies: 1 },
  export: { ...LUCK_CARDS.export, good: true, copies: 1 },
  weeds: { ...LUCK_CARDS.weeds, good: false, copies: 1 },
  strike: { ...LUCK_CARDS.strike, good: false, copies: 1 },
  cherryPanic: { ...LUCK_CARDS.cherryPanic, good: false, copies: 1 },
  disaster: { ...LUCK_CARDS.disaster, good: true, copies: 1 },
  taxes: { ...LUCK_CARDS.taxes, good: false, copies: 1 },
  coop: { ...LUCK_CARDS.coop, good: true, copies: 1 },
  hireOut: { ...LUCK_CARDS.hireOut, good: true, copies: 1 },
  weights: { ...LUCK_CARDS.weights, good: true, copies: 1 },
}
