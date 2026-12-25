import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ALL_LOTS, HARVEST_RATES, LOTS, type Lot } from '../engine/data'
import { CROPS, HOUSE_RULES, PLANTING_DAY, TERMS, YEARS_END } from '../names'
import {
  capital, harvestValue, lotCount, minDown, netAssets, propertyDebt, propertyValue, tradeBlock, usd,
  type Action, type Bundle, type Player, type Rules, type State,
} from '../engine/engine'
import { Icon } from './icons'

type Send = (a: Action) => void

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className={wide ? 'wide' : ''} onClose={onClose} aria-label={title}>
      <header><h2>{title}</h2><button className="quiet" onClick={() => ref.current?.close()}>Close</button></header>
      {children}
    </dialog>
  )
}

function Amount({ label, min, max, step, value, set }: { label: string; min: number; max: number; step: number; value: number; set: (n: number) => void }) {
  return (
    <label className="amount">
      <span>{label}<output>{usd(value)}</output></span>
      {/* The top of the range may not sit on a step, so the last notch snaps to it. */}
      <input type="range" min={0} max={Math.ceil((max - min) / step)} value={Math.ceil((value - min) / step)}
        onChange={e => set(Math.min(max, min + Number(e.target.value) * step))} aria-valuetext={usd(value)} />
    </label>
  )
}

export function BuyDialog({ p, lot, rules, send, onClose }: { p: Player; lot: Lot; rules?: Rules; send: Send; onClose: () => void }) {
  const { price, name, detail } = LOTS[lot]
  const min = minDown(p, lot, rules), max = Math.min(price, p.cash)
  const [down, setDown] = useState(min)
  const covered = price - down, owed = propertyDebt(covered, rules)
  return (
    <Dialog title={`Buy ${name}`} onClose={onClose}>
      <p>{detail}. {usd(price)} in all.</p>
      <Amount label="Cash down" min={min} max={max} step={500} value={down} set={setDown} />
      <dl className="sums">
        {rules?.propertyFee ? <><dt>{capital(TERMS.bank)} covers</dt><dd>{usd(covered)}</dd><dt>Loan fee</dt><dd>{usd(owed - covered)}</dd></> : <><dt>Borrowed</dt><dd>{usd(covered)}</dd></>}
        <dt>Cash left</dt><dd>{usd(p.cash - down)}</dd>
        <dt>Total debt</dt><dd>{usd(p.debt + owed)}</dd>
      </dl>
      <button className="primary" onClick={() => { send({ type: 'buy', option: lot, down }); onClose() }}>Buy for {usd(down)} down</button>
    </Dialog>
  )
}

export function RepayDialog({ p, send, onClose }: { p: Player; send: Send; onClose: () => void }) {
  const max = Math.min(p.cash, p.debt), min = Math.min(500, max)
  const [n, setN] = useState(max)
  return (
    <Dialog title={`Repay ${TERMS.bank}`} onClose={onClose}>
      <Amount label="Repay" min={min} max={max} step={500} value={n} set={setN} />
      <dl className="sums"><dt>Cash left</dt><dd>{usd(p.cash - n)}</dd><dt>Debt left</dt><dd>{usd(p.debt - n)}</dd></dl>
      <button className="primary" onClick={() => { send({ type: 'repay', amount: n }); onClose() }}>Repay {usd(n)}</button>
    </Dialog>
  )
}

const empty: Bundle = { cash: 0, options: [], lots: [] }
function Side({ st, p, x, set }: { st: State; p: Player; x: Bundle; set: (b: Bundle) => void }) {
  const pick = (key: 'options' | 'lots', lot: Lot, have: number) => {
    const n = x[key].filter(l => l === lot).length
    const change = (to: number) => set({ ...x, [key]: [...x[key].filter(l => l !== lot), ...Array<Lot>(to).fill(lot)] })
    const label = key === 'options' ? `Option: ${LOTS[lot].name}` : `${LOTS[lot].name}${LOTS[lot].qty > 1 ? `, ${LOTS[lot].qty} ${LOTS[lot].unit}` : ''}`
    return (
      <div className="pick" key={key + lot}>
        <Icon name={lot} /><span>{label}</span>
        <button aria-label={`Fewer: ${label}`} disabled={!n} onClick={() => change(n - 1)}>−</button>
        <output>{n}/{have}</output>
        <button aria-label={`More: ${label}`} disabled={n >= have} onClick={() => change(n + 1)}>+</button>
      </div>
    )
  }
  return (
    <section>
      <h3><i className="dot" style={{ background: p.color }} />{p.name} gives</h3>
      <label className="cash">Cash, up to {usd(Math.max(0, p.cash))}
        <input type="number" min={0} max={Math.max(0, p.cash)} step={500} value={x.cash || ''} placeholder="0"
          onChange={e => set({ ...x, cash: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
      </label>
      {ALL_LOTS.map(l => { const n = p.options.filter(o => o === l).length; return n > 0 && pick('options', l, n) })}
      {ALL_LOTS.map(l => { const n = lotCount(st, p, l); return n > 0 && pick('lots', l, n) })}
    </section>
  )
}
export type Deal = Extract<Action, { type: 'trade' }>
/** Online a deal is an offer the other farmer has to accept; on a shared screen it happens at once. */
export function TradeDialog({ st, a, online, onDeal, onClose }: { st: State; a: number; online: boolean; onDeal: (d: Deal) => void; onClose: () => void }) {
  const others = st.players.filter(p => !p.out && p.id !== a)
  const [b, setB] = useState(others[0].id)
  const [give, setGive] = useState(empty)
  const [get, setGet] = useState(empty)
  const deal = { type: 'trade', a, b, give, get } as const
  const block = tradeBlock(st, deal)
  return (
    <Dialog title="Make a deal" onClose={onClose} wide>
      {others.length > 1 && <label className="with">With <select value={b} onChange={e => { setB(Number(e.target.value)); setGet(empty) }}>
        {others.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select></label>}
      <div className="sides">
        <Side st={st} p={st.players[a]} x={give} set={setGive} />
        <Side st={st} p={st.players[b]} x={get} set={setGet} />
      </div>
      <p className="hint" role="status">{block ?? (online ? `${st.players[b].name} will be asked to accept.` : 'Both farmers should agree before you shake on it.')}</p>
      <button className="primary" disabled={!!block} onClick={() => { onDeal(deal); onClose() }}>{online ? 'Send offer' : 'Shake on it'}</button>
    </Dialog>
  )
}

function History({ st }: { st: State }) {
  const series = st.players.map(p => ({ p, pts: p.out ? p.history : [...p.history, netAssets(st, p)] }))
  const longest = Math.max(2, ...series.map(s => s.pts.length))
  const all = series.flatMap(s => s.pts)
  const lo = Math.min(0, ...all), hi = Math.max(...all, 50_000) * 1.05
  const X = (i: number) => 52 + (i / (longest - 1)) * 520
  const Y = (v: number) => 190 - ((v - lo) / (hi - lo)) * 175
  const step = [25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000].find(s => (hi - lo) / s <= 5) ?? 2_000_000
  const ticks = Array.from({ length: Math.floor(hi / step) + 1 }, (_, i) => i * step)
  return (
    <svg className="history" viewBox="0 0 580 214" role="img" aria-label="Net assets of each player by turn">
      {ticks.map(t => <g key={t}><line x1="52" x2="572" y1={Y(t)} y2={Y(t)} /><text x="46" y={Y(t) + 4} textAnchor="end">{t >= 1_000_000 ? `$${t / 1_000_000}M` : `$${t / 1000}k`}</text></g>)}
      {st.goal < hi && <line className="goal" x1="52" x2="572" y1={Y(st.goal)} y2={Y(st.goal)} />}
      {series.map(({ p, pts }) => <g key={p.id}>
        <polyline points={pts.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} stroke={p.color} />
        <circle cx={X(pts.length - 1)} cy={Y(pts.at(-1)!)} r="4" fill={p.color}><title>{p.name}: {usd(pts.at(-1)!)}</title></circle>
      </g>)}
      <text x="312" y="210" textAnchor="middle">Turns taken</text>
    </svg>
  )
}
export function Standings({ st }: { st: State }) {
  const ranked = [...st.players].sort((a, b) => Number(a.out) - Number(b.out) || netAssets(st, b) - netAssets(st, a))
  return (
    <>
      <div className="scroll"><table>
        <thead><tr><th>Farmer</th><th>Cash</th><th>Property</th><th>Debt</th><th>Net assets</th></tr></thead>
        <tbody>{ranked.map(p => (
          <tr key={p.id}><th><i className="dot" style={{ background: p.color }} />{p.name}{p.out && ' (out)'}</th>
            <td>{usd(p.cash)}</td><td>{usd(propertyValue(st, p))}</td><td>{usd(p.debt)}</td><td><b>{usd(netAssets(st, p))}</b></td></tr>
        ))}</tbody>
      </table></div>
      <History st={st} />
    </>
  )
}

/** What each roll pays for each crop, before doublings and bills. */
export function HarvestChart() {
  const chart = [['hay', 'hay', capital(CROPS.hay), 10, 6], ['wheat', 'grain', `${capital(CROPS.wheat)} or ${CROPS.corn}`, 10, 6], ['cherries', 'fruit', `${capital(CROPS.cherries)} or ${CROPS.apples}`, 5, 4], ['livestock', 'livestock', capital(CROPS.livestock), 10, 6]] as const
  return (
    <>
      <div className="charts">{chart.map(([crop, holding, title, per, cols]) => (
        <div className="scroll" key={crop}><table>
          <caption>{title} ({crop === 'livestock' ? 'cows' : 'acres'})</caption>
          <thead><tr><th>Roll</th>{Array.from({ length: cols }, (_, i) => <th key={i}>{(i + 1) * per}</th>)}</tr></thead>
          <tbody>{HARVEST_RATES[holding].rates.map((_, r) => <tr key={r}><th>{r + 1}</th>
            {Array.from({ length: cols }, (_, i) => <td key={i}>{harvestValue(crop, (i + 1) * per, r + 1).toLocaleString('en-US')}</td>)}</tr>)}</tbody>
        </table></div>
      ))}</div>
      <p className="hint">Bigger farms keep scaling past the last column.</p>
    </>
  )
}

export function Guide({ goal, rules, onClose }: { goal: number; rules?: Rules; onClose: () => void }) {
  return (
    <Dialog title="How to play" onClose={onClose} wide>
      <div className="guide">
        <p>Grow a 20-acre farm to {usd(goal)} in net assets. That is cash plus property, minus debt.</p>
        <ul>
          <li><b>Each turn</b>, roll, move, harvest if you can, then follow the week’s news.</li>
          <li><b>Harvest</b> once per season strip, on the first week you land in it. Grain gives you {CROPS.wheat} and {CROPS.corn}; fruit gives you {CROPS.cherries} and {CROPS.apples}. An operating bill comes out of every harvest.</li>
          <li><b>Buy</b> from {YEARS_END} through {PLANTING_DAY}. You need an option card and at least 20% in cash. {capital(TERMS.bank)} lends the rest, up to $50,000 in total.</li>
          <li><b>{capital(CROPS.livestock)}:</b> the home farm holds 20 cows. For more, lease a ridge. Each ridge goes to one farmer, and only its cows count as assets.</li>
          <li><b>Short of cash?</b> Emergency loans add $5,000 of debt but pay out $4,000. Out of credit too? Your property is auctioned from half price.</li>
          <li><b>To win</b>, call an audit. It happens when you next reach {YEARS_END}. If you fall short, the others fine you up to 25% of your net assets. If you pass, the richest farmer wins.</li>
          <li><b>Deals</b> for cash, options and property are open during any turn.</li>
        </ul>
        {(!!rules?.yearInterest || rules?.propertyFee) && <><h3>{HOUSE_RULES.title} in this game</h3>
          <ul>
            {rules.yearInterest > 0 && <li><b>Yearly interest:</b> every new year you pay {rules.yearInterest}% of your debt, on top of any interest the board charges.</li>}
            {rules.propertyFee && <li><b>Property loans:</b> you owe $5,000 for every $4,000 {TERMS.bank} puts toward a purchase.</li>}
          </ul></>}
        <h3>Harvest chart</h3>
        <HarvestChart />
      </div>
    </Dialog>
  )
}
