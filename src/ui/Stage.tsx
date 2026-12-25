// Whatever needs the table's attention right now, shown over the field.
import { useEffect, useState, type ReactNode } from 'react'
import { LOTS, SPACES, ZONES } from '../engine/data'
import { CROPS, LUCK_CARDS, TERMS } from '../names'
import {
  bidBlock, capital, debtor, harvestModifiers, lotCount, notesAvailable, ownedLots, quantity, usd,
  type State,
} from '../engine/engine'
import { jurors } from '../online/room'
import { Standings, TradeDialog } from './Dialogs'
import { Die, Icon } from './icons'
import type { Table } from './table'

function Sheet({ eyebrow, title, tone = 'plain', color, children }: { eyebrow?: string; title: string; tone?: string; color?: string; children: ReactNode }) {
  return (
    <section className={`sheet ${tone}`} style={color ? { borderTopColor: color } : undefined} role="dialog" aria-label={title}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2>{title}</h2>
      {children}
    </section>
  )
}

/** Shows the buttons to whoever decides, and tells everyone else who they are waiting for. */
function Decide({ st, table, who, children }: { st: State; table: Table; who: number; children: ReactNode }) {
  const role = table.role(who), name = st.players[who].name
  if (role === 'watch') return <p className="waiting">Waiting for {name}{table.away(who) ? ', who is offline' : ''}.</p>
  return <>{role === 'cover' && <p className="waiting">{name} is away, so anyone can play this for them.</p>}{children}</>
}

export function Stage({ st, table }: { st: State; table: Table }) {
  const [trading, setTrading] = useState(false)
  const { send } = table
  const p = st.players[st.current]
  const c = st.card

  if (st.phase === 'over') return (
    <Sheet eyebrow="The books are closed" title={`${st.players[st.winner!].name} wins`} tone="good wide" color={st.players[st.winner!].color}>
      <p>{st.ending}</p>
      <Standings st={st} />
      {table.again
        ? <button className="primary" autoFocus onClick={table.again}>{table.online ? 'Play again with this table' : 'New game'}</button>
        : <p className="waiting">The host can start another game.</p>}
    </Sheet>
  )

  if (st.auction) return <AuctionSheet st={st} table={table} />

  if (c?.kind === 'info') return (
    <Sheet key={st.log.length + c.title} eyebrow={c.eyebrow} title={c.title} tone={c.tone} color={p.color}>
      {c.amount !== undefined && <p className="big">{c.amount > 0 ? '+' : ''}{usd(c.amount)}</p>}
      <p>{c.text}</p>
      {c.option && <p className="option"><Icon name={c.option} size={28} /><span><b>{LOTS[c.option].name}</b>{LOTS[c.option].detail}. {usd(LOTS[c.option].price)}.</span></p>}
      <Decide st={st} table={table} who={p.id}><button className="primary" autoFocus onClick={() => send({ type: 'continue' })}>Continue</button></Decide>
    </Sheet>
  )

  if (c?.kind === 'harvest') {
    const zone = ZONES.find(z => z.id === c.zoneId)!
    const qty = quantity(st, p, zone.crop)
    const { notes } = harvestModifiers(p, zone)
    return (
      <Sheet key={c.zoneId} eyebrow={SPACES[p.pos].name} title={zone.name} color={p.color}>
        <p>{p.name} has {zone.crop === 'livestock' ? `${qty} cows with calves to sell` : `${qty} acres of ${CROPS[zone.crop]} ready`}.</p>
        {notes.length > 0 && <p className="mods">{notes.join(', ')}</p>}
        {p.garnished && <p className="mods">{capital(TERMS.taxOffice)} is taking this check.</p>}
        <Decide st={st} table={table} who={p.id}><button className="primary" autoFocus onClick={() => send({ type: 'harvest' })}>Roll for the harvest</button></Decide>
      </Sheet>
    )
  }

  if (c?.kind === 'harvested') {
    const r = c.result, net = r.check - r.expense.amount
    return (
      <Sheet key={`r${st.rollId}`} eyebrow={r.zone} title={`${r.qty} ${r.crop === 'livestock' ? 'cows' : 'acres'}, rolled ${r.roll}`} tone={net >= 0 ? 'good' : 'bad'} color={p.color}>
        <Die value={r.roll} />
        <dl className="sums">
          <dt>Chart value</dt><dd>{usd(r.chart)}</dd>
          {r.notes.length > 0 && <><dt>{r.notes.join(', ')}</dt><dd>{usd(r.check)}</dd></>}
          <dt>{r.expense.title}<small>{r.expense.text}</small></dt><dd>{r.expense.amount ? usd(-r.expense.amount) : '$0'}</dd>
          <dt className="total">{net >= 0 ? `${table.isMe(p.id) ? 'You take' : `${p.name} takes`} home` : `${table.isMe(p.id) ? 'You pay' : `${p.name} pays`}`}</dt><dd className="total">{usd(Math.abs(net))}</dd>
        </dl>
        <Decide st={st} table={table} who={p.id}><button className="primary" autoFocus onClick={() => send({ type: 'continue' })}>Continue</button></Decide>
      </Sheet>
    )
  }

  if (c?.kind === 'estate') return (
    <Sheet eyebrow={TERMS.luck} title={LUCK_CARDS.estate.title} color={p.color}>
      <p>{LUCK_CARDS.estate.text} {table.isMe(p.id) ? 'You have' : `${p.name} has`} {usd(p.cash)}.</p>
      <Decide st={st} table={table} who={p.id}><div className="row">
        {table.role(p.id) === 'own' && <button className="primary" disabled={p.cash < 10_000} onClick={() => send({ type: 'estate', accept: true })}>Pay $10,000</button>}
        {table.role(p.id) === 'own' && p.cash < 10_000 && notesAvailable(p) > 0 && <button onClick={() => send({ type: 'loan', player: p.id, notes: 1 })}>Borrow $5,000, get $4,000</button>}
        <button onClick={() => send({ type: 'estate', accept: false })}>Turn it down</button>
      </div></Decide>
    </Sheet>
  )

  if (c?.kind === 'penalty') return <Penalty st={st} net={c.netAssets} max={c.max} table={table} />

  const owing = debtor(st)
  if (owing) {
    const room = notesAvailable(owing)
    const need = Math.min(room, Math.ceil(-owing.cash / 4000))
    return (
      <Sheet eyebrow="Bills due" title={`${owing.name} is ${usd(-owing.cash)} short`} tone="bad" color={owing.color}>
        <p>{room ? `Emergency loans add $5,000 of debt and pay out $4,000. There is room for ${room} more.` : capital(TERMS.bank) + ' will not lend any more. Make a deal, or the farm goes to auction.'}</p>
        <Decide st={st} table={table} who={owing.id}><div className="row">
          {room > 0 && <button className="primary" onClick={() => send({ type: 'loan', player: owing.id, notes: need })}>Borrow {usd(need * 5000)}, get {usd(need * 4000)}</button>}
          {table.role(owing.id) === 'own' && <button onClick={() => setTrading(true)}>Make a deal</button>}
          {room === 0 && <button className="danger" onClick={() => send({ type: 'bankrupt' })}>Hold the auction</button>}
        </div></Decide>
        {trading && <TradeDialog st={st} a={owing.id} online={!!table.online} onDeal={table.deal} onClose={() => setTrading(false)} />}
      </Sheet>
    )
  }
  return null
}

function Penalty({ st, net, max, table }: { st: State; net: number; max: number; table: Table }) {
  const [n, setN] = useState(max)
  const p = st.players[st.current]
  return (
    <Sheet eyebrow="Audit" title={`${p.name} fell short`} tone="bad" color={p.color}>
      <p>The books show {usd(net)}, not {usd(st.goal)}. The other farmers set the fine.</p>
      {table.online ? <FineVote st={st} max={max} table={table} /> : <>
      <label className="amount"><span>Fine<output>{usd(n)}</output></span>
        <input type="range" min={0} max={max} step={100} value={n} onChange={e => setN(Number(e.target.value))} aria-valuetext={usd(n)} /></label>
      <button className="primary" onClick={() => table.send({ type: 'penalty', amount: n })}>Pay {usd(n)}</button></>}
    </Sheet>
  )
}

function FineVote({ st, max, table }: { st: State; max: number; table: Table }) {
  const { fine, you } = table.online!
  const [n, setN] = useState(fine?.amount ?? max)
  const jury = jurors(st, i => table.role(i) === 'cover')
  if (!jury.includes(you)) return jury.length || you !== st.current
    ? <p className="waiting">{fine ? `${usd(fine.amount)} has been proposed. ` : ''}Waiting for the other farmers to agree.</p>
    : <button className="primary" onClick={() => table.post({ t: 'fine', amount: 0 })}>Nobody is here to fine you. Carry on</button>
  const waiting = jury.filter(j => !fine?.agreed.includes(j)).map(j => st.players[j].name)
  return <>
    {fine && <p role="status"><b>{usd(fine.amount)}</b> proposed. Still to agree: {waiting.join(', ')}.</p>}
    {fine && !fine.agreed.includes(you) && <button className="primary" onClick={() => table.post({ t: 'fine', amount: fine.amount })}>Agree to {usd(fine.amount)}</button>}
    <label className="amount"><span>{fine ? 'Suggest another fine' : 'Suggest a fine'}<output>{usd(n)}</output></span>
      <input type="range" min={0} max={max} step={100} value={n} onChange={e => setN(Number(e.target.value))} aria-valuetext={usd(n)} /></label>
    <button disabled={fine?.amount === n} onClick={() => table.post({ t: 'fine', amount: n })}>Suggest {usd(n)}</button>
  </>
}

/** True once the auctioneer has waited long enough after the last bid. */
function useGavel(table: Table): boolean {
  const room = table.online
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!room || !room.soldIn) { setReady(true); return }
    setReady(false)
    const t = setTimeout(() => setReady(true), room.soldIn + 150)
    return () => clearTimeout(t)
  }, [room])
  return ready
}

function AuctionSheet({ st, table }: { st: State; table: Table }) {
  const { send } = table
  const ready = useGavel(table)
  const a = st.auction!
  const seller = st.players[a.debtor]
  if (!a.lot) return (
    <Sheet eyebrow={`Auctioneer: ${st.players[a.auctioneer].name}`} title={`${seller.name}’s farm auction`} color={seller.color}>
      <p>{seller.name} has {usd(seller.cash)} in cash and {usd(seller.debt)} of debt. Selling stops once the debts are paid with $5,000 to spare. </p>
      <Decide st={st} table={table} who={a.auctioneer}><p>Pick a lot:</p><div className="lots">{ownedLots(st, seller).map(l => (
        <button key={l} onClick={() => send({ type: 'auctionLot', lot: l })}><Icon name={l} />
          <span><b>{LOTS[l].name}</b>{lotCount(st, seller, l) > 1 ? `${lotCount(st, seller, l)} lots, ` : ''}from {usd(LOTS[l].price / 2)}</span></button>
      ))}</div></Decide>
    </Sheet>
  )
  const raise = [500, 1000, 5000]
  return (
    <Sheet eyebrow={`${seller.name}’s farm auction`} title={LOTS[a.lot].name} color={seller.color}>
      <p>{LOTS[a.lot].detail}. List price {usd(LOTS[a.lot].price)}.</p>
      <p className="big" role="status">{usd(a.bid)} <small>{a.bidder === null ? `opening bid, held by ${TERMS.bank}` : `from ${st.players[a.bidder].name}`}</small></p>
      <div className="bidders">{st.players.filter(o => !o.out && o.id !== seller.id).map(o => (
        <div key={o.id}>
          <span><i className="dot" style={{ background: o.color }} />{o.name}<small>{usd(o.cash)}</small></span>
          {table.role(o.id) === 'own' && a.bidder === null && <button disabled={!!bidBlock(st, o, a.bid)} onClick={() => send({ type: 'bid', player: o.id, amount: a.bid })}>{usd(a.bid)}</button>}
          {table.role(o.id) === 'own' && raise.map(r => <button key={r} disabled={!!bidBlock(st, o, a.bid + r)} onClick={() => send({ type: 'bid', player: o.id, amount: a.bid + r })}
            aria-label={`${o.name} bids ${usd(a.bid + r)}`}>+{usd(r)}</button>)}
        </div>
      ))}</div>
      <Decide st={st} table={table} who={a.auctioneer}>
        <button className="primary" disabled={!ready} onClick={() => send({ type: 'sold' })}>{ready ? 'Sold to' : 'Going to'} {a.bidder === null ? TERMS.bank : st.players[a.bidder].name}</button>
      </Decide>
    </Sheet>
  )
}
