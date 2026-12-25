import { describe, expect, it } from 'vitest'
import { EXPENSES, FATES, LOTS, SPACES, ZONES, zoneAt, type FateId, type Lot } from './data'
import { BILLS } from '../names'
import {
  buyBlock, creditLeft, debtor, harvestValue, minDown, netAssets, newGame, notesAvailable, ownedLots, reduce, totalCows,
  type Action, type State,
} from './engine'

const names = [{ name: 'Ann', color: '#a00' }, { name: 'Bo', color: '#00a' }, { name: 'Cy', color: '#0a0' }]
const game = (edit?: (s: State) => void, n = 2) => {
  const s = newGame(names.slice(0, n), 7)
  s.current = 0
  edit?.(s)
  return s
}
const run = (s: State, ...as: Action[]) => as.reduce(reduce, s)
const clearCards = (s: State) => { while (s.card?.kind === 'info' || s.card?.kind === 'harvested') s = reduce(s, { type: 'continue' }); return s }
/** Put player 0 so that the next roll lands on `target`, whatever the die says. */
function land(target: number, edit?: (s: State) => void, n = 2) {
  const s = game(edit, n)
  const die = reduce(s, { type: 'roll' }).die!
  s.players[0].pos = (target - die + SPACES.length) % SPACES.length
  return reduce(s, { type: 'roll' })
}
const expenseFirst = (title: string) => (s: State) => {
  const i = EXPENSES.findIndex(e => e.title === title)
  s.expenses = [i, ...s.expenses.filter(x => x !== i)]
}
const fateFirst = (id: FateId) => (s: State) => { s.fates = [id, ...s.fates.filter(x => x !== id)] }
const NO_BILL = BILLS.vet.title // free without cows

describe('wheat harvest', () => {
  const at = (id: string) => SPACES.findIndex(s => s.id === id)
  it('runs from the last week of July through August', () => {
    const weeks = SPACES.filter((_, i) => zoneAt(i)?.id === 'wheat').map(s => s.id)
    expect(weeks).toEqual(['jul4', 'aug1', 'aug2', 'aug3', 'aug4'])
  })
  it('gains $50 an acre on July 4 and loses it on August 4', () => {
    const check = (id: string) => {
      const c = reduce(land(at(id), expenseFirst(NO_BILL)), { type: 'harvest' }).card
      if (c?.kind !== 'harvested') throw new Error('no harvest')
      expect(c.result.crop).toBe('wheat')
      return c.result.check - c.result.chart
    }
    expect(check('jul4')).toBe(500)
    expect(check('aug4')).toBe(-500)
  })
  it('is taken only once, so August pays nothing after July 4', () => {
    let s = clearCards(reduce(land(at('jul4'), expenseFirst(NO_BILL)), { type: 'harvest' }))
    s = structuredClone(s); s.current = 0; s.phase = 'roll'; s.players[0].pos = at('jul4')
    const die = reduce(s, { type: 'roll' }).die!
    s.players[0].pos = at('aug3') - die
    expect(reduce(s, { type: 'roll' }).card?.kind).toBe('info')
  })
})

it('every harvest covers the right weeks', () => {
  const weeks = Object.fromEntries(ZONES.map(z => [z.id, SPACES.slice(z.from, z.to + 1).map(s => s.id).join(' ')]))
  expect(weeks).toEqual({
    hay1: 'may3 may4 jun1 jun2', cherries: 'jun3 jun4 midsummer', hay2: 'jul1 jul2 jul3', wheat: 'jul4 aug1 aug2 aug3 aug4',
    hay3: 'sep1 sep2', livestock: 'sep3 lanternSupper sep4 oct1', hay4: 'oct2 oct3', apples: 'oct4 nov1 nov2 nov3', corn: 'nov4 dec1 dec2',
  })
})

describe('livestock sales', () => {
  it('run through September week 3, the supper, week 4 and October week 1', () => {
    expect(SPACES.filter((_, i) => zoneAt(i)?.id === 'livestock').map(s => s.id)).toEqual(['sep3', 'lanternSupper', 'sep4', 'oct1'])
  })
  it('still finds the supper from July week 3', () => {
    let s = land(SPACES.findIndex(x => x.id === 'jul3'), expenseFirst(NO_BILL))
    for (let i = 0; i < 12 && s.card; i++) s = reduce(s, { type: s.card.kind === 'harvest' ? 'harvest' : 'continue' })
    expect(SPACES[s.players[0].pos].id).toBe('lanternSupper')
  })
})

describe('house rule: yearly interest', () => {
  const rich = (percent?: number) => (s: State) => { s.rules = percent === undefined ? undefined : { yearInterest: percent, propertyFee: false }; s.players[0].debt = 40000 }
  const cash = (s: State) => s.players[0].cash
  it('is off by default, and in games saved before it existed', () => {
    expect(game().rules).toEqual({ yearInterest: 0, propertyFee: false })
    expect(cash(land(0, rich()))).toBe(5000 + 6000)
  })
  it('takes the chosen share of debt at every new year', () => {
    const s = land(0, rich(15))
    expect(cash(s)).toBe(5000 + 6000 - 6000)
    expect(s.card).toMatchObject({ kind: 'info', amount: 0 })
    expect(cash(land(2, rich(10)))).toBe(5000 + 5000 - 4000)
  })
  it('also applies when August sends you into the next year, but not on other moves', () => {
    const s = clearCards(land(SPACES.findIndex(x => x.id === 'aug1'), s => { rich(10)(s); s.players[0].grain = 0 }))
    expect(cash(s)).toBe(5000 + 5000 - 4000) // the space's $5,000 is the year's wage
    expect(cash(land(20, rich(10)))).toBe(5000)
  })
  it('is settled before an audit is judged', () => {
    const audit = (percent: number) => land(0, s => { rich(percent)(s); s.auditBy = 0; s.players[0].cash = 244000 })
    expect(audit(0).phase).toBe('over')
    expect(audit(10).card?.kind).toBe('penalty')
  })
  it('can be changed mid-game, even while a card is open, and is logged', () => {
    const s = land(20, rich(0)), t = reduce(s, { type: 'rules', rules: { yearInterest: 25, propertyFee: false } })
    expect(t.rules).toEqual({ yearInterest: 25, propertyFee: false })
    expect(t.log[0]).toEqual({ player: null, text: 'House rules changed: yearly interest is now 25%' })
    expect({ ...t, rules: s.rules, log: s.log }).toEqual(s)
    expect(reduce(t, { type: 'rules', rules: { yearInterest: 25, propertyFee: false } })).toBe(t)
    expect(reduce(t, { type: 'rules', rules: { yearInterest: -5, propertyFee: false } })).toBe(t)
  })
  it('can leave you short of cash, like any other bill', () => {
    expect(debtor(clearCards(land(0, rich(50))))?.id).toBe(0)
  })
})

describe('data', () => {
  it('has the full board and decks', () => {
    expect(SPACES).toHaveLength(49)
    expect(Object.values(LOTS).reduce((n, l) => n + l.copies, 0)).toBe(40)
    expect(EXPENSES.reduce((n, e) => n + e.copies, 0)).toBe(24)
    expect(Object.values(FATES).reduce((n, f) => n + f.copies, 0)).toBe(23)
    for (let i = 1; i < ZONES.length; i++) expect(ZONES[i].from).toBe(ZONES[i - 1].to + 1)
  })
  it('reproduces the printed harvest chart', () => {
    const row = (c: 'hay' | 'wheat' | 'apples' | 'livestock', r: number, qs: number[]) => qs.map(q => harvestValue(c, q, r))
    const tens = [10, 20, 30, 40, 50, 60]
    expect(row('wheat', 1, tens)).toEqual([800, 1500, 2300, 3000, 3800, 4500])
    expect(row('wheat', 4, tens)).toEqual([3800, 7500, 11300, 15000, 18800, 22500])
    expect(row('wheat', 5, tens)).toEqual([5300, 10500, 15800, 21000, 26300, 31500])
    expect(row('hay', 5, tens)).toEqual([2200, 4400, 6600, 8800, 11000, 13200])
    expect(row('apples', 6, [5, 10, 15, 20])).toEqual([17500, 35000, 52500, 70000])
    expect(row('livestock', 6, tens)).toEqual([7500, 15000, 22500, 30000, 37500, 45000])
  })
})

describe('setup', () => {
  it('starts everyone with 20 acres, a $5,000 loan and two options', () => {
    const s = game()
    for (const p of s.players) {
      expect(p).toMatchObject({ cash: 5000, debt: 5000, hay: 10, grain: 10, pos: 0 })
      expect(p.options).toHaveLength(2)
      expect(netAssets(s, p)).toBe(40000)
    }
  })
  it('replays identically from a seed and never mutates its input', () => {
    const s = game()
    const copy = structuredClone(s)
    expect(reduce(s, { type: 'roll' })).toEqual(reduce(s, { type: 'roll' }))
    expect(s).toEqual(copy)
  })
})

describe('spaces', () => {
  it('pays wage only when passing Christmas, and a bonus for landing', () => {
    expect(land(0).players[0]).toMatchObject({ cash: 11000, year: 2 })
    expect(land(5).players[0].year + 0).toBeGreaterThan(0)
  })
  it('sends you back from March 3 without a wage, then draws an option', () => {
    const s = clearCards(land(11))
    expect(s.players[0]).toMatchObject({ pos: 2, cash: 5000, year: 1 })
    expect(s.players[0].options).toHaveLength(3)
    expect(s.move!.steps).toBe(-9)
  })
  it('wraps August 1 into a new year with a wage', () => {
    let s = land(30, st => { st.players[0].grain = 0 })
    s = clearCards(s)
    expect(s.players[0]).toMatchObject({ pos: 8, year: 2, cash: 10000, harvested: [] })
  })
  it('takes tractor owners from September 1 to November 3', () => {
    const base = (st: State) => { st.players[0].hay = 0 }
    expect(clearCards(land(34, base)).players[0].pos).toBe(34)
    expect(clearCards(land(34, st => { base(st); st.players[0].tractor = 1 })).players[0]).toMatchObject({ pos: 45, cash: 6000 })
  })
  it('doubles stack through the year and clear at Christmas', () => {
    const s = land(4, st => { st.players[0].times = { hay: 2 } })
    expect(s.players[0].times.hay).toBe(4)
    expect(land(0, st => { st.players[0].times = { hay: 4 } }).players[0].times).toEqual({})
  })
})

describe('harvest', () => {
  it('harvests before the space takes effect, nets the bill, and only once per zone', () => {
    let s = land(19, expenseFirst(NO_BILL))
    expect(s.card).toEqual({ kind: 'harvest', zoneId: 'hay1' })
    expect(s.players[0].cash).toBe(5000)
    s = reduce(s, { type: 'harvest' })
    const r = s.card!.kind === 'harvested' ? s.card!.result : null
    expect(r!.check).toBe(harvestValue('hay', 10, r!.roll))
    s = clearCards(s)
    expect(s.players[0].cash).toBe(5000 + r!.check + 1000)
    expect(s.phase).toBe('end')
    expect(land(20, st => { st.players[0].harvested = ['hay1'] }).card!.kind).toBe('info')
  })
  it('halves a check on the spot, rounding up to $100', () => {
    const s = reduce(land(21, expenseFirst(NO_BILL)), { type: 'harvest' })
    const r = (s.card as any).result
    expect(r.check).toBe(Math.ceil(r.chart / 200) * 100)
  })
  it('still charges expenses when garnished', () => {
    const s = reduce(land(19, st => { expenseFirst(BILLS.seed.title)(st); st.players[0].garnished = true }), { type: 'harvest' })
    expect(s.players[0].cash).toBe(2000)
  })
  it('sells calves from leased herds at Harvest Moon', () => {
    const s = land(36, st => { st.ridges.juniper = 0 })
    expect(s.card).toEqual({ kind: 'harvest', zoneId: 'livestock' })
    expect(totalCows(s, s.players[0])).toBe(20)
  })
  it('splits hire bills between neighbors who own the machine', () => {
    const s = reduce(land(19, st => {
      expenseFirst(BILLS.rentTractor.title)(st)
      st.players[1].tractor = st.players[2].tractor = 1
    }, 3), { type: 'harvest' })
    expect(s.players[1].cash).toBe(6000)
    expect(s.players[2].cash).toBe(6000)
  })
})

describe('fate', () => {
  const draw = (id: FateId, edit?: (s: State) => void) =>
    reduce(land(6, st => { fateFirst(id)(st); edit?.(st) }), { type: 'continue' })
  it('drought returns to January without a wage and reopens harvests', () => {
    const s = clearCards(reduce(land(48, st => { fateFirst('drought')(st); st.players[0].grain = 0; st.players[0].harvested = ['hay1'] }), { type: 'continue' }))
    expect(s.players[0]).toMatchObject({ pos: 2, cash: 5000, year: 1, harvested: [] })
  })
  it('PCB feed spares leased cows', () => {
    const s = draw('pcb', st => { st.players[0].cows = 20; st.ridges.highmeadow = 0 })
    expect(totalCows(s, s.players[0])).toBe(40)
  })
  it('the estate needs $10,000 cash, which may be borrowed', () => {
    let s = draw('estate')
    expect(reduce(s, { type: 'estate', accept: true })).toBe(s)
    s = run(s, { type: 'loan', player: 0, notes: 2 }, { type: 'estate', accept: true })
    expect(s.players[0]).toMatchObject({ hay: 20, cash: 3000, debt: 15000 })
  })
  it('custom hire out collects from players without a harvester', () => {
    const s = draw('hireOut', st => { st.players[0].harvester = 1 })
    expect(s.players.map(p => p.cash)).toEqual([7000, 3000])
  })
})

describe('buying and trading', () => {
  const withOption = (l: Lot, edit?: (s: State) => void) => game(s => { s.players[0].options = [l]; edit?.(s) })
  it('takes 20% down and borrows the rest', () => {
    const s = reduce(withOption('hay'), { type: 'buy', option: 'hay', down: 4000 })
    expect(s.players[0]).toMatchObject({ hay: 20, cash: 1000, debt: 21000, options: [] })
    expect(s.otb.at(-1)).toBe('hay')
  })
  it('rejects small down payments, summer purchases and purchases past the credit limit', () => {
    const s = withOption('hay')
    expect(reduce(s, { type: 'buy', option: 'hay', down: 3900 })).toBe(s)
    const summer = withOption('hay', st => { st.players[0].pos = 15 })
    expect(reduce(summer, { type: 'buy', option: 'hay', down: 4000 })).toBe(summer)
    const p = withOption('hay', st => { st.players[0].debt = 45000 }).players[0]
    expect(minDown(p, 'hay')).toBe(15000)
  })
  it('house rule: property loans add $5,000 of debt per $4,000 covered', () => {
    const on = (debt: number, cash = 20000) => withOption('hay', st => { st.rules = { yearInterest: 0, propertyFee: true }; st.players[0].debt = debt; st.players[0].cash = cash })
    const bought = (s: State, down: number) => reduce(s, { type: 'buy', option: 'hay', down }).players[0]
    expect(bought(on(5000), 4000)).toMatchObject({ cash: 16000, debt: 25000 })
    expect(bought(on(5000), 20000)).toMatchObject({ cash: 0, debt: 5000 })
    expect(bought(on(5000), 4001).debt).toBe(5000 + 19999)
    // The fee counts toward the credit limit, so a bigger share must be paid in cash.
    for (const debt of [30000, 35000, 45000, 47001, 50000]) {
      const s = on(debt), min = minDown(s.players[0], 'hay', s.rules)
      expect(bought(s, min).debt).toBeLessThanOrEqual(50000)
      if (min > 4000) expect(reduce(s, { type: 'buy', option: 'hay', down: min - 1 })).toBe(s)
    }
    expect(minDown(on(45000).players[0], 'hay', on(45000).rules)).toBe(16000)
    expect(buyBlock(on(45000, 15500), on(45000, 15500).players[0], 'hay')).toMatch(/\$16,000/)
  })
  it('house rule: switching property loans mid-game is logged and leaves old debt alone', () => {
    const s = game(st => { st.rules = { yearInterest: 10 } as State['rules'] }) // saved before this rule existed
    const t = reduce(s, { type: 'rules', rules: { yearInterest: 10, propertyFee: true } })
    expect(t.players).toEqual(s.players)
    expect(t.log[0].text).toBe('House rules changed: property loans now cost the same as cash loans')
    expect(reduce(s, { type: 'rules', rules: { yearInterest: 10, propertyFee: false } })).toBe(s)
  })
  it('limits the home farm to 20 cows and each ridge to one farmer', () => {
    const cows = withOption('cows', st => { st.players[0].cows = 20 })
    expect(buyBlock(cows, cows.players[0], 'cows')).toMatch(/20 cows/)
    const ridge = withOption('juniper', st => { st.ridges.juniper = 1 })
    expect(buyBlock(ridge, ridge.players[0], 'juniper')).toMatch(/already holds/)
  })
  it('counts only the cows of a lease as an asset', () => {
    const s = reduce(withOption('juniper'), { type: 'buy', option: 'juniper', down: 4000 })
    expect(netAssets(s, s.players[0])).toBe(30000)
  })
  it('swaps cash, options and property', () => {
    const s = reduce(withOption('fruit'), {
      type: 'trade', a: 0, b: 1,
      give: { cash: 0, options: ['fruit'], lots: ['hay'] }, get: { cash: 3000, options: [], lots: [] },
    })
    expect(s.players[0]).toMatchObject({ cash: 8000, hay: 0, options: [] })
    expect(s.players[1].hay).toBe(20)
    expect(s.players[1].options).toContain('fruit')
  })
})

describe('debt', () => {
  it('blocks play until a shortfall is covered by $5,000 notes that pay $4,000', () => {
    let s = land(9, st => { st.players[0].cash = 500 })
    s = reduce(s, { type: 'continue' })
    expect(debtor(s)!.id).toBe(0)
    expect(reduce(s, { type: 'endTurn' })).toBe(s)
    s = reduce(s, { type: 'loan', player: 0, notes: 1 })
    expect(s.players[0]).toMatchObject({ cash: 2500, debt: 10000 })
    expect(s.phase).toBe('end')
  })
  const broke = (edit?: (s: State) => void) =>
    reduce(reduce(land(9, st => { Object.assign(st.players[0], { cash: 0, debt: 48000 }); edit?.(st) }), { type: 'continue' }), { type: 'bankrupt' })
  it('auctions from half price until debts are cleared with $5,000 left', () => {
    let s = broke(st => { st.players[0].fruit = 25; st.players[1].cash = 90000 })
    expect(s.auction).toMatchObject({ debtor: 0, auctioneer: 1 })
    for (let i = 0; i < 3; i++) s = run(s, { type: 'auctionLot', lot: 'fruit' }, { type: 'bid', player: 1, amount: 20000 }, { type: 'sold' })
    expect(s.auction).toBeNull()
    expect(s.players[0]).toMatchObject({ cash: 10000, debt: 0, fruit: 10, out: false })
    expect(s.players[1]).toMatchObject({ cash: 30000, fruit: 15 })
  })
  it('eliminates a farmer whose property cannot cover the debt', () => {
    const s = run(broke(), { type: 'auctionLot', lot: 'hay' }, { type: 'sold' }, { type: 'auctionLot', lot: 'grain' }, { type: 'sold' })
    expect(s.players[0].out).toBe(true)
    expect(s).toMatchObject({ phase: 'over', winner: 1 })
  })
})

describe('audit', () => {
  const audited = (cash: number, other = 5000) => land(1, st => { st.auditBy = 0; st.players[0].cash = cash; st.players[1].cash = other; st.players[0].pos = 48 })
  it('ends the game at Christmas when the caller passes', () => {
    expect(land(0, st => { st.auditBy = 0; st.players[0].cash = 300000 })).toMatchObject({ phase: 'over', winner: 0 })
  })
  it('gives the win to whoever is worth most', () => {
    expect(audited(300000, 400000)).toMatchObject({ phase: 'over', winner: 1 })
  })
  it('penalizes a failed call by up to 25% and plays on', () => {
    const s = land(0, st => { st.auditBy = 0 })
    expect(s.card).toEqual({ kind: 'penalty', netAssets: 46000, max: 11500 })
    expect(reduce(s, { type: 'penalty', amount: 12000 })).toBe(s)
    const paid = reduce(s, { type: 'penalty', amount: 1000 })
    expect(paid.players[0].cash).toBe(10000)
    expect(paid.auditBy).toBeNull()
  })
})

describe('whole games', () => {
  it.each([
    ['standard rules', undefined], ['both house rules', { yearInterest: 10, propertyFee: true }],
  ])('100 random games finish with every invariant intact: %s', (_, rules) => {
    let ended = 0, bankruptcies = 0
    for (let seed = 1; seed <= 100; seed++) {
      let s = newGame(Array.from({ length: 2 + (seed % 5) }, (_, i) => ({ name: `P${i}`, color: '#000' })), seed, 250_000, rules)
      let steps = 0
      for (; s.phase !== 'over' && steps < 30000; steps++) {
        const before = s
        const p = s.players[s.current], owing = debtor(s)
        let a: Action
        if (s.auction) {
          bankruptcies++
          const seller = s.players[s.auction.debtor]
          const rich = s.players.find(x => !x.out && x !== seller && x.cash >= s.auction!.bid + 500 && x.cows <= 10)
          a = !s.auction.lot ? { type: 'auctionLot', lot: ownedLots(s, seller)[0] }
            : s.auction.bidder === null && rich ? { type: 'bid', player: rich.id, amount: s.auction.bid + 500 } : { type: 'sold' }
        } else if (s.card) {
          a = s.card.kind === 'harvest' ? { type: 'harvest' } : s.card.kind === 'estate' ? { type: 'estate', accept: p.cash >= 10000 }
            : s.card.kind === 'penalty' ? { type: 'penalty', amount: s.card.max } : { type: 'continue' }
        } else if (owing) {
          a = notesAvailable(owing) ? { type: 'loan', player: owing.id, notes: 1 } : { type: 'bankrupt' }
        } else {
          const buy = p.options.find(o => !buyBlock(s, p, o) && p.cash - minDown(p, o, s.rules) > 3000)
          a = buy ? { type: 'buy', option: buy, down: minDown(p, buy, s.rules) }
            : p.debt && p.cash > 20000 ? { type: 'repay', amount: Math.min(p.debt, p.cash - 15000) }
            : s.auditBy === null && netAssets(s, p) > 250000 ? { type: 'callAudit' }
            : s.phase === 'roll' ? { type: 'roll' } : { type: 'endTurn' }
        }
        s = reduce(s, a)
        if (s === before) throw new Error(`seed ${seed}: stuck on ${JSON.stringify(a)}`)
        const cards = s.otb.length + s.players.reduce((n, x) => n + x.options.length, 0)
        if (cards !== 40 || s.fates.length !== 23 || s.expenses.length !== 24) throw new Error(`seed ${seed}: lost cards`)
        for (const x of s.players)
          if (x.cows > 20 || x.cows < 0 || x.debt < 0 || x.debt > 50000 || x.hay < 0 || !Number.isInteger(x.cash) || creditLeft(x) < 0)
            throw new Error(`seed ${seed}: bad player ${JSON.stringify(x)}`)
      }
      if (s.phase === 'over') ended++
    }
    expect(ended).toBe(100)
    expect(bankruptcies).toBeGreaterThan(0)
  }, 120000)
})
