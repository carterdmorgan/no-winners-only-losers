import { useCallback, useEffect, useReducer, useState } from 'react'
import boardPicture from '../assets/board.webp'
import { HouseRules, HouseRulesDialog } from './HouseRules'
import { roomId } from '../online/room'
import { hasSeat, type Session } from '../online/useRoom'
import { LOTS, RIDGES, SPACES, type Lot } from '../engine/data'
import {
  buyBlock, capital, debtor, isWinter, netAssets, newGame, notesAvailable, reduce, rulesOf, STANDARD_RULES, usd,
  type Player, type State,
} from '../engine/engine'
import { CROPS, HOUSE_RULES, PLANTING_DAY, TAGLINE, TERMS, TITLE, YEARS_END } from '../names'
import { COLORS, GOALS, NAME_LENGTH } from '../colors'
import { Board } from './Board'
import { BuyDialog, Dialog, Guide, HarvestChart, RepayDialog, Standings, TradeDialog } from './Dialogs'
import { Die, Icon } from './icons'
import { Offers, Online, type Entry } from './Online'
import { Stage } from './Stage'
import type { Table } from './table'

const SAVE = 'no-winners-only-losers-save'

const load = (): State | null => {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as State | null
    return s?.version === 1 ? s : null
  } catch { return null }
}
const store = (s: State | null) => {
  try { s ? localStorage.setItem(SAVE, JSON.stringify(s)) : localStorage.removeItem(SAVE) } catch { /* private mode: play on without saving */ }
}

const params = () => new URLSearchParams(location.search)
/** ?as=anything gives this tab its own seat, so one browser can play several farmers while testing. */
const seatName = () => params().get('as') ?? ''
function showInUrl(game: string | null) {
  const q = params()
  if (game) q.set('game', game)
  else q.delete('game')
  history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`)
}

export function App() {
  const [game, setGame] = useState<State | null>(null)
  // A link or refresh goes straight back to a seat this browser already holds.
  const [session, setSession] = useState<Session | null>(() => {
    const s = { game: params().get('game') ?? '', name: '', create: false, as: seatName() }
    return s.game && hasSeat(s) ? s : null
  })
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(load)
  const out = useCallback((why: string) => { setSession(null); setError(why); if (!why) showInUrl(null) }, [])

  if (game) return <LocalGame key={game.seed} initial={game} quit={() => { setSaved(load()); setGame(null) }} />
  if (session) return <Online session={session} onOut={out} />
  return <Setup saved={saved} start={setGame} error={error} enter={e => {
    setError('')
    showInUrl(e.game)
    setSession({ ...e, as: seatName() })
  }} />
}

function Setup({ saved, start, error, enter }: { saved: State | null; start: (s: State) => void; error: string; enter: (e: Entry) => void }) {
  const [shared, setShared] = useState(false)
  const [guide, setGuide] = useState(false)
  return (
    <main className="setup start">
      <div>
      <h1>{TITLE}</h1>
      <p className="lede">{TAGLINE}</p>
      <div className="modes" role="group" aria-label="How to play together">
        <button aria-pressed={!shared} onClick={() => setShared(false)}>Everyone on their own screen</button>
        <button aria-pressed={shared} onClick={() => setShared(true)}>Share this screen</button>
      </div>
      {shared ? <SharedForm saved={saved} start={start} /> : <OnlineForm error={error} enter={enter} />}
      <button className="quiet help" onClick={() => setGuide(true)}>How to play</button>
      </div>
      {/* A picture of the real board. Retake it when the board's look changes. */}
      <img src={boardPicture} width={1700} height={1331} alt="The board partway through a four-player game: a road of weeks around the edge, with hills and each player’s farm in the middle." />
      {guide && <Guide goal={250_000} onClose={() => setGuide(false)} />}
    </main>
  )
}

function OnlineForm({ error, enter }: { error: string; enter: (e: Entry) => void }) {
  const [game, setGame] = useState(params().get('game') ?? '')
  const [name, setName] = useState('')
  const invited = !!params().get('game')
  const go = (create: boolean) => enter({ game: game.trim(), name, create })
  const ready = !!roomId(game)
  return (
    <form onSubmit={e => { e.preventDefault(); if (ready) go(false) }}>
      {error && <p className="error" role="alert">{error}</p>}
      <label className="field-label">Game name
        <input value={game} maxLength={40} onChange={e => setGame(e.target.value)} placeholder="sunday-dinner" autoCapitalize="none" autoComplete="off" autoFocus={!invited} /></label>
      <label className="field-label">Your name
        <input value={name} maxLength={NAME_LENGTH} onChange={e => setName(e.target.value)} autoComplete="given-name" autoFocus={invited} /></label>
      <div className="row"><button className="primary" disabled={!ready}>Join game</button>
        <button type="button" disabled={!ready} onClick={() => go(true)}>Create this game</button></div>
    </form>
  )
}

function SharedForm({ saved, start }: { saved: State | null; start: (s: State) => void }) {
  const [names, setNames] = useState(['', ''])
  const [goal, setGoal] = useState(250_000)
  const [rules, setRules] = useState(STANDARD_RULES)
  const resumable = saved && saved.phase !== 'over'
  const begin = () => {
    const s = newGame(names.map((n, i) => ({ name: n.trim() || `${TERMS.defaultPlayer} ${i + 1}`, color: COLORS[i] })), crypto.getRandomValues(new Int32Array(1))[0], goal, rules)
    store(s)
    start(s)
  }
  return (
    <form onSubmit={e => { e.preventDefault(); begin() }}>
      {resumable && <button type="button" className="resume" onClick={() => start(saved)}>
        <b>Resume your game</b><span>{saved.players.map(p => p.name).join(', ')}</span></button>}
      <fieldset><legend>Who is farming?</legend>
        {names.map((n, i) => (
          <div className="name" key={i}>
            <i className="dot" style={{ background: COLORS[i] }} />
            <input aria-label={`Name of farmer ${i + 1}`} placeholder={`${TERMS.defaultPlayer} ${i + 1}`} maxLength={NAME_LENGTH} value={n}
              onChange={e => setNames(names.map((x, k) => (k === i ? e.target.value : x)))} />
            {names.length > 2 && <button type="button" className="quiet" aria-label={`Remove farmer ${i + 1}`} onClick={() => setNames(names.filter((_, k) => k !== i))}>Remove</button>}
          </div>
        ))}
        {names.length < 6 && <button type="button" onClick={() => setNames([...names, ''])}>Add a farmer</button>}
      </fieldset>
      <label className="goal">Play to
        <select value={goal} onChange={e => setGoal(Number(e.target.value))}>{GOALS.map(([g, label]) => <option key={g} value={g}>{label}</option>)}</select>
      </label>
      <HouseRules rules={rules} onChange={setRules} />
      <div><button className="primary">Start farming</button></div>
    </form>
  )
}

function LocalGame({ initial, quit }: { initial: State; quit: () => void }) {
  const [st, send] = useReducer(reduce, initial)
  useEffect(() => store(st), [st])
  const table: Table = {
    online: null, role: () => 'own', isMe: () => true, away: () => false, send, deal: send, post: () => {},
    again: () => { store(null); quit() },
  }
  return <Game st={st} table={table} quit={quit} />
}

/** Walks the last mover's token week by week. Everyone else is already where the state says. */
function usePositions(st: State) {
  const mv = st.move
  const [walk, setWalk] = useState({ id: mv?.id ?? 0, step: Infinity })
  const total = mv ? Math.abs(mv.steps) : 0
  const step = !mv ? 0 : walk.id === mv.id ? Math.min(walk.step, total) : 0
  const moving = !!mv && step < total
  useEffect(() => {
    if (!mv || !moving) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setWalk({ id: mv.id, step: total }); return }
    const t = setTimeout(() => setWalk({ id: mv.id, step: step + 1 }), Math.min(190, 2400 / total))
    return () => clearTimeout(t)
  }, [mv, moving, step, total])
  const n = SPACES.length
  const positions = st.players.map(p => moving && p.id === mv!.player ? (mv!.from + Math.sign(mv!.steps) * step + n) % n : p.pos)
  return { positions, moving }
}

type Open = null | 'trade' | 'repay' | 'standings' | 'guide' | 'chart' | 'rules' | 'log' | 'menu' | { buy: Lot }

export function Game({ st, table, quit }: { st: State; table: Table; quit: () => void }) {
  const { send, online } = table
  const [open, setOpen] = useState<Open>(null)
  const { positions, moving } = usePositions(st)
  const close = useCallback(() => setOpen(null), [])

  // Online, this panel is always your own farm. On a shared screen it follows the turn.
  const now = st.players[st.current]
  const p = online ? st.players[online.you] : now
  const role = table.role(now.id)
  const quiet = !moving && !st.card && !st.auction && !debtor(st) && (st.phase === 'roll' || st.phase === 'end')
  const free = quiet && p === now
  const turn = p === now ? '' : ` for ${now.name}`
  const winter = isWinter(p.pos)
  return (
    <div className="game">
      <div className="field">
        <Board state={st} positions={positions} />
        {!moving && <div className="stage"><Stage st={st} table={table} /></div>}
      </div>
      <aside style={{ '--player': p.color } as React.CSSProperties}>
        <header>
          <div><h1>{p.name}</h1><p>Year {p.year}, {SPACES[positions[p.id]].name}</p></div>
          {st.die && <span key={st.rollId} className="rolled"><Die value={st.die} /></span>}
        </header>
        <div className="action">
          {st.phase === 'end'
            ? <button className="primary" disabled={!quiet || role === 'watch'} onClick={() => send({ type: 'endTurn' })}>{role === 'watch' ? `${now.name}’s turn` : `End turn${turn}`}</button>
            : <button className="primary" disabled={!quiet || role === 'watch'} onClick={() => send({ type: 'roll' })}>{role === 'watch' ? `${now.name}’s turn` : `Roll and move${turn}`}</button>}
          {online && role !== 'own' && table.away(now.id) && <p className="hint">{role === 'cover' ? `${now.name} is away, so anyone can play this turn.` : `${now.name} is offline.`}</p>}
        </div>
        {online && <Offers st={st} table={table} />}
        <dl className="ledger">
          <div><dt>Cash</dt><dd>{usd(p.cash)}</dd></div>
          <div><dt>Debt</dt><dd>{usd(p.debt)}</dd></div>
          <div><dt>Net assets</dt><dd>{usd(netAssets(st, p))}</dd></div>
        </dl>
        <div className="progress" role="img" aria-label={`${Math.round((netAssets(st, p) / st.goal) * 100)}% of the ${usd(st.goal)} goal`}>
          <i style={{ width: `${Math.max(0, Math.min(100, (netAssets(st, p) / st.goal) * 100))}%` }} /></div>
        <Holdings st={st} p={p} />
        <YearNotes p={p} audit={st.auditBy === p.id} />

        <section className="options">
          <h2>{TERMS.options}</h2>
          <p className="hint">{winter ? `${capital(TERMS.landOffice)} is open until ${PLANTING_DAY}.` : `Buying reopens at ${YEARS_END}.`}</p>
          {p.options.length === 0 && <p>None in hand.</p>}
          <ul>{p.options.map((o, i) => {
            const why = buyBlock(st, p, o)
            return <li key={i}><Icon name={o} /><span><b>{LOTS[o].name}</b><small>{winter && why ? why : `${LOTS[o].detail}, ${usd(LOTS[o].price)}`}</small></span>
              {winter && <button disabled={!free || !!why} aria-label={`Buy ${LOTS[o].name}`} onClick={() => setOpen({ buy: o })}>Buy</button>}</li>
          })}</ul>
        </section>

        <div className="tools">
          <button disabled={online ? p.out || st.phase === 'over' : !free} onClick={() => setOpen('trade')}>Make a deal</button>
          <button disabled={!free || Math.min(p.cash, p.debt) <= 0} onClick={() => setOpen('repay')}>Repay loan</button>
          <button disabled={!free || !notesAvailable(p)} title="Adds $5,000 of debt and pays out $4,000" onClick={() => send({ type: 'loan', player: p.id, notes: 1 })}>Borrow $4,000<small>adds $5,000 debt</small></button>
          <button disabled={!free || st.auditBy !== null} onClick={() => send({ type: 'callAudit' })}>Call an audit<small>{st.auditBy === null ? `needs ${usd(st.goal)}` : `called by ${st.players[st.auditBy].name}`}</small></button>
        </div>
        <nav>
          <button className="quiet" onClick={() => setOpen('standings')}>Standings</button>
          <button className="quiet" onClick={() => setOpen('chart')}>Harvest chart</button>
          <button className="quiet" onClick={() => setOpen('log')}>Log</button>
          <button className="quiet" onClick={() => setOpen('guide')}>How to play</button>
          <button className="quiet" onClick={() => setOpen('rules')}>{HOUSE_RULES.title}</button>
          <button className="quiet" onClick={() => setOpen('menu')}>Leave</button>
        </nav>
      </aside>

      {open === 'trade' && <TradeDialog st={st} a={p.id} online={!!online} onDeal={table.deal} onClose={close} />}
      {open === 'repay' && <RepayDialog p={p} send={send} onClose={close} />}
      {open === 'standings' && <Dialog title="Standings" onClose={close} wide><Standings st={st} /></Dialog>}
      {open === 'rules' && <HouseRulesDialog rules={rulesOf(st)} onClose={close}
        onSave={st.phase === 'over' || (online && online.host !== online.you) ? undefined : rules => (online ? table.post({ t: 'rules', rules }) : send({ type: 'rules', rules }))} />}
      {open === 'chart' && <Dialog title="Harvest chart" onClose={close} wide><div className="guide">
        <p>Find your roll down the side and your acres or cows across the top.</p><HarvestChart /></div></Dialog>}
      {open === 'guide' && <Guide goal={st.goal} rules={st.rules} onClose={close} />}
      {open === 'log' && <Dialog title="Log" onClose={close}><ol className="log">{st.log.map((l, i) => <li key={st.log.length - i}>
        {l.player !== null && <><i className="dot" style={{ background: st.players[l.player].color }} /><b>{st.players[l.player].name}</b> </>}{l.text}</li>)}</ol></Dialog>}
      {open === 'menu' && <Dialog title="Leave the game" onClose={close}>
        <p>{online ? 'Your seat is kept. Open this game again in this browser to pick up where you left off. If you are gone for a while, the others can play on for you.' : 'Your game is saved in this browser. You can also stop here and let the highest net assets win.'}</p>
        <div className="row"><button className="primary" onClick={quit}>{online ? 'Leave' : 'Save and leave'}</button>
          {(!online || online.host === online.you) && <button disabled={!quiet} onClick={() => { send({ type: 'timeUp' }); close() }}>End game and count up</button>}
          {online?.host === online?.you && online && <button onClick={() => table.post({ t: 'lock', on: !online.locked })}>{online.locked ? 'Unlock the game' : 'Lock out newcomers'}</button>}</div></Dialog>}
      {open && typeof open === 'object' && <BuyDialog rules={st.rules} p={p} lot={open.buy} send={send} onClose={close} />}
    </div>
  )
}

function Holdings({ st, p }: { st: State; p: Player }) {
  const items: [Lot, number, string][] = [
    ['hay', p.hay, 'acres of hay'], ['grain', p.grain, 'acres of grain'], ['fruit', p.fruit, 'acres of fruit'], ['cows', p.cows, 'cows at home'],
    ['tractor', p.tractor, p.tractor === 1 ? 'tractor' : 'tractors'], ['harvester', p.harvester, p.harvester === 1 ? 'harvester' : 'harvesters'],
  ]
  const ridges = RIDGES.filter(r => st.ridges[r] === p.id)
  return (
    <ul className="holdings">
      {items.filter(([, n]) => n > 0).map(([l, n, label]) => <li key={l} className={`h-${l}`} title={`${n} ${label}`}><Icon name={l} /><b>{n}</b><span>{label}</span></li>)}
      {ridges.map(r => <li key={r} className="h-ridge"><Icon name={r} /><b>{LOTS[r].qty}</b><span>cows on {LOTS[r].name}</span></li>)}
    </ul>
  )
}

function YearNotes({ p, audit }: { p: Player; audit: boolean }) {
  const notes = [
    ...Object.entries(p.times).filter(([, x]) => x !== 1).map(([c, x]) => `${capital(CROPS[c as keyof typeof CROPS])} ×${x} this year`),
    ...Object.entries(p.perAcre).map(([c, x]) => `${capital(CROPS[c as keyof typeof CROPS])} ${x > 0 ? '+' : ''}${usd(x)} an acre`),
    ...(p.garnished ? ['Harvest checks garnished'] : []),
    ...(p.calfYears ? [`${capital(CROPS.livestock)} checks ×1.5`] : []),
    ...(audit ? [`Audit at ${YEARS_END}`] : []),
  ]
  return notes.length ? <ul className="notes">{notes.map(n => <li key={n}>{n}</li>)}</ul> : null
}
