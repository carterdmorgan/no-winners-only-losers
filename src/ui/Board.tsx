import { useEffect, useState, type CSSProperties } from 'react'
import { CHRISTMAS, JULY4, LOTS, MOON, RIDGES, SPACES, SPRING, ZONES, zoneAt, type Lot } from '../engine/data'
import { leasedCows, lotCount, netAssets, usd, type Player, type State } from '../engine/engine'
import { Icon } from './icons'

// The year is a road around the valley, clockwise from the top left, with a landmark on each corner.
// Every side is --d deep, and the weeks between two corners share that side equally.
type Side = 'top' | 'right' | 'bottom' | 'left'
const CORNERS = [CHRISTMAS, SPRING, JULY4, MOON]
const SIDES: { side: Side; from: number; to: number }[] = [
  { side: 'top', from: CHRISTMAS + 1, to: SPRING - 1 }, { side: 'right', from: SPRING + 1, to: JULY4 - 1 },
  { side: 'bottom', from: JULY4 + 1, to: MOON - 1 }, { side: 'left', from: MOON + 1, to: SPACES.length - 1 },
]
/** The space's color: its harvest, or just the time of year before the first one. */
const tint = (pos: number) => `z-${zoneAt(pos)?.crop ?? (pos <= SPRING ? 'winter' : 'spring')}`
const LENGTH = '(100% - 2 * var(--d))'

/** Where a run of weeks on one side sits. */
function place(from: number, to: number): { side: Side; box: CSSProperties } {
  const s = SIDES.find(x => from >= x.from && to <= x.to)!
  const n = s.to - s.from + 1, len = to - from + 1
  const start = s.side === 'top' || s.side === 'right' ? from - s.from : s.to - to
  const offset = `calc(var(--d) + ${LENGTH} * ${start / n})`, size = `calc(${LENGTH} * ${len / n})`
  return s.side === 'top' || s.side === 'bottom'
    ? { side: s.side, box: { left: offset, width: size, [s.side]: 0, height: 'var(--d)' } }
    : { side: s.side, box: { top: offset, height: size, [s.side]: 0, width: 'var(--d)' } }
}
const cornerBox = (k: number): CSSProperties => ({ [k < 2 ? 'top' : 'bottom']: 0, [k === 0 || k === 3 ? 'left' : 'right']: 0, width: 'var(--d)', height: 'var(--d)' })

/** Tokens stand in a row inside a corner. Along a side they stand on the verge, so they never cover a week's story. */
function tokenSpot(pos: number, k: number, count: number): CSSProperties {
  const c = CORNERS.indexOf(pos)
  if (c >= 0) {
    const step = `min(24px, (var(--d) - 36px) / ${Math.max(1, count - 1)})`, along = `calc(5px + ${step} * ${k})`
    return { [c === 0 || c === 3 ? 'left' : 'right']: along, [c < 2 ? 'top' : 'bottom']: 'calc(var(--d) - 31px)' }
  }
  const { side } = place(pos, pos)
  const s = SIDES.find(x => x.side === side)!
  const i = side === 'top' || side === 'right' ? pos - s.from : s.to - pos
  const middle = `calc(var(--d) + ${LENGTH} * ${(i + 0.5) / (s.to - s.from + 1)} - 13px)`
  const inward = `calc(var(--d) - 7px + ${k * 17}px)`
  return side === 'top' || side === 'bottom' ? { left: middle, [side]: inward } : { top: middle, [side]: inward }
}

/** The story, with its last sentence, which is what happens to you, in bold. */
function Story({ text }: { text: string }) {
  const m = text.match(/^(.*[.!?])\s+(.+)$/)
  return m ? <>{m[1]} <strong>{m[2]}</strong></> : <strong>{text}</strong>
}

/** A week at reading size, on the valley side of its space. */
function Closeup({ pos }: { pos: number }) {
  const c = CORNERS.indexOf(pos)
  const sp = SPACES[pos], z = zoneAt(pos)
  let style: CSSProperties
  if (c >= 0) style = { [c < 2 ? 'top' : 'bottom']: 'calc(var(--d) + 6px)', [c === 0 || c === 3 ? 'left' : 'right']: 'calc(var(--d) + 6px)' }
  else {
    const { side } = place(pos, pos)
    const s = SIDES.find(x => x.side === side)!
    const i = side === 'top' || side === 'right' ? pos - s.from : s.to - pos
    const f = (i + 0.5) / (s.to - s.from + 1)
    // Lines up with the space, sliding so that it always stays on the board.
    style = side === 'top' || side === 'bottom'
      ? { [side]: 'calc(var(--d) + 6px)', left: `calc(var(--d) + ${LENGTH} * ${f})`, transform: `translateX(${-f * 100}%)` }
      : { [side]: 'calc(var(--d) + 6px)', top: `calc(var(--d) + ${LENGTH} * ${f})`, transform: `translateY(${-f * 100}%)` }
  }
  return <div className={`closeup ${tint(pos)}`} style={style} aria-hidden="true">{z && <small>{z.name}</small>}<h3>{c >= 0 ? sp.name : sp.short}</h3><p><Story text={sp.text} /></p></div>
}

const ART = [
  // Year's End: a lit barn in the snow
  <><path fill="#24424f" d="M0 0h100v60H0z" /><path fill="#fff" d="M0 47q25-9 50-2t50-3v18H0z" /><path fill="#b3261e" d="M30 48V29l9-10 13-5 13 5 9 10v19z" /><path fill="#fff" d="M27 30 38 17l14-6 14 6 11 13-4 1-9-10-12-5-12 5-9 10z" /><path fill="#f4dc74" d="M45 48V34h14v14zM48 22h8v6h-8z" /><path fill="none" stroke="#b3261e" strokeWidth="1.5" d="M52 34v14M45 41h14" />{[[12, 12], [22, 30], [86, 10], [78, 24], [93, 33], [8, 36], [32, 8], [68, 7]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.4" fill="#fff" />)}</>,
  // Planting Day: sun over fresh rows
  <><path fill="#bcd9dd" d="M0 0h100v60H0z" /><circle cx="50" cy="26" r="13" fill="#f4c542" /><path stroke="#f4c542" strokeWidth="2.5" strokeLinecap="round" d="M50 8V4M31 26h-5M74 26h-5M36.5 12.5 33 9M63.5 12.5 67 9" /><path fill="#7a5636" d="M0 30h100v30H0z" /><path stroke="#5a3d25" strokeWidth="3" d="M47 30 8 60M49 30 34 60M51 30l15 30M53 30l39 30" /><g fill="none" stroke="#8cc152" strokeWidth="2.2" strokeLinecap="round"><path d="M21 52v-6m0 1q-4 0-5-4m5 4q4 0 5-4M50 54v-7m0 1q-5 0-6-4m6 4q5 0 6-4M79 52v-6m0 1q-4 0-5-4m5 4q4 0 5-4" /></g></>,
  // Midsummer Picnic: pie on a checked cloth, under bunting
  <><path fill="#a9d3e0" d="M0 0h100v60H0z" /><path fill="#8bb565" d="M0 30q50-10 100 0v30H0z" /><path fill="#fff" d="M10 60 22 38h56l12 22z" /><path fill="#d9534a" d="m22 38-4 7h12l2-7zm20 0-2 7h10v-7zm18 0v7h10l-2-7zM30 45l-3 8h12l1-8zm20 0v8h11l-1-8zm20 0 2 8h13l-4-8z" /><path fill="#e2dfd3" d="M31 42h38l-5 7H36z" /><path fill="#d79a4e" d="M33 41q17-17 34 0z" /><path stroke="#8a4b22" strokeWidth="1.8" strokeLinecap="round" d="m43 36 2 3m5-5v4m7-2-2 3" /><path fill="none" stroke="#fff" strokeWidth="1.2" d="M0 6q50 14 100 0" /><path fill="#d9534a" d="m9 8 9 2-6 8zM45 13h10l-5 8zM82 10l9-2-3 10z" /><path fill="#f4dc74" d="m27 11 9 1-5 8zM64 12l9-1-4 9z" /></>,
  // Lantern Supper: lanterns over a long table
  <><path fill="#2c2a4a" d="M0 0h100v60H0z" /><circle cx="82" cy="13" r="7" fill="#f7ecc0" /><path fill="none" stroke="#f7ecc0" strokeWidth="1" d="M0 8q25 12 50 4t50 14" /><g fill="#f29f3d" stroke="#7a3d12" strokeWidth="1.2"><rect x="11" y="14" width="11" height="14" rx="4" /><rect x="35" y="16" width="11" height="14" rx="4" /><rect x="60" y="16" width="11" height="14" rx="4" /></g><path fill="#ffe08a" d="M14 18h5v6h-5zM38 20h5v6h-5zM63 20h5v6h-5z" /><path fill="#8a5a34" d="M6 44h88v5H6zM13 49h4v11h-4zM83 49h4v11h-4z" /><path fill="#f5f0e2" d="M20 44a6 5 0 0 1 12 0zM66 44a6 5 0 0 1 12 0z" /><path fill="#b3261e" d="M42 44a8 8 0 0 1 16 0z" /></>,
]

export function Board({ state, positions }: { state: State; positions: number[] }) {
  const here = positions[state.current]
  const [look, setLook] = useState<number | null>(null)
  // A tap opens a space; the next tap anywhere else closes it.
  useEffect(() => {
    if (look === null) return
    const away = (e: Event) => { if (!(e.target as Element).closest('.cell')) setLook(null) }
    document.addEventListener('click', away)
    return () => document.removeEventListener('click', away)
  }, [look])
  return (
    <div className="board">
      <Valley st={state} />
      <ol aria-label="The year, one space per week">
        {SPACES.map((sp, i) => {
          const c = CORNERS.indexOf(i)
          const { side, box } = c >= 0 ? { side: 'corner', box: cornerBox(c) } : place(i, i)
          return (
            <li key={i} className={`cell ${side} ${tint(i)} ${i === here ? 'here' : ''}`} style={box}
              onPointerEnter={e => { if (e.pointerType === 'mouse') setLook(i) }} onPointerLeave={e => { if (e.pointerType === 'mouse') setLook(null) }}
              onClick={e => { if ((e.nativeEvent as PointerEvent).pointerType !== 'mouse') setLook(look === i ? null : i) }}>
              <p><b>{c >= 0 ? sp.name : sp.short}</b> <Story text={sp.text} /></p>
              {c >= 0 && <svg viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{ART[c]}</svg>}
            </li>
          )
        })}
      </ol>
      {/* A one-space strip is too short for its name, which is then on the rest of the season around the corner. */}
      {ZONES.flatMap(z => SIDES.map(s => {
        const from = Math.max(z.from, s.from), to = Math.min(z.to, s.to)
        if (from > to) return null
        const { side, box } = place(from, to)
        return <div key={z.name + s.side} className={`strip ${side} z-${z.crop}`} style={box}><span>{to > from && z.name}</span></div>
      }))}
      {state.players.map(p => {
        if (p.out) return null
        const mates = state.players.filter(o => !o.out && positions[o.id] === positions[p.id])
        return (
          <div key={p.id} className={`token ${p.id === state.current ? 'active' : ''}`} role="img" aria-label={`${p.name} is on ${SPACES[p.pos].name}`}
            style={{ background: p.color, ...toTopLeft(tokenSpot(positions[p.id], mates.indexOf(p), mates.length)) }}>
            {/\d$/.test(p.name) ? p.name.at(-1) : p.name[0].toUpperCase()}
          </div>
        )
      })}
      {look !== null && <Closeup pos={look} />}
    </div>
  )
}

/** Tokens slide with a transition, which only works if they always use the same two properties. */
function toTopLeft(s: CSSProperties): CSSProperties {
  const flip = (v: unknown) => `calc(100% - 26px - (${String(v).replace(/^calc/, '')}))`
  return { left: s.left ?? flip(s.right), top: s.top ?? flip(s.bottom) }
}

const HILLS = [
  'M0 100 C14 82 18 46 38 38 C52 32 58 14 72 18 C92 24 96 58 120 66 C140 72 150 88 160 100Z',
  'M0 100 C10 70 26 62 40 60 C56 58 60 26 82 22 C100 19 104 44 118 48 C138 54 146 80 160 100Z',
  'M0 100 C12 60 30 34 52 32 L108 30 C132 32 148 64 160 100Z',
  'M0 100 L24 58 C30 30 40 22 56 22 L112 20 C126 20 132 40 138 60 L160 100Z',
]

/** The middle of the board: leased range up in the hills, then a farm for every player. */
function Valley({ st }: { st: State }) {
  const n = st.players.length
  return (
    <div className="valley">
      <ul className="range" aria-label="Range for lease">
        {RIDGES.map((r, i) => {
          const holder = st.ridges[r] === null ? null : st.players[st.ridges[r]!]
          return (
            <li key={r} title={LOTS[r].detail}>
              <svg viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true">
                <path d={HILLS[i]} />
              </svg>
              <div><b>{LOTS[r].name}</b>
                {holder
                  ? <><span className="held" style={{ background: holder.color }}>{holder.name}</span>
                    <span className="herd">{Array.from({ length: LOTS[r].qty / 10 }, (_, k) => <Icon key={k} name="cows" size={17} />)}</span></>
                  : <span>{LOTS[r].qty} cows, {usd(LOTS[r].price)}</span>}
              </div>
            </li>
          )
        })}
      </ul>
      <div className="farms" style={{ gridTemplateColumns: `repeat(${n === 2 || n === 4 ? 2 : 3}, minmax(0, 1fr))` }}>
        {st.players.map(p => <Farm key={p.id} st={st} p={p} />)}
      </div>
    </div>
  )
}

const PLOTS: Lot[] = ['hay', 'grain', 'fruit', 'cows', 'tractor', 'harvester']

/** Fewest columns, so the biggest plots, that still fit the farm's height. */
function columns(plots: number, players: number) {
  const widthToHeight = players === 2 ? 1.2 : players === 3 ? 0.8 : players === 4 ? 2.7 : 2.2
  let c = 3
  while (Math.ceil(plots / c) * 0.82 * (widthToHeight / c) > 1) c++
  return c
}

function Farm({ st, p }: { st: State; p: Player }) {
  const plots = PLOTS.flatMap(l => Array.from({ length: lotCount(st, p, l) }, (_, i) => ({ l, i })))
  const cols = columns(plots.length, st.players.length)
  const range = leasedCows(st, p.id)
  // Each plot's tooltip gives the farm's total of that kind; the header's gives everything.
  const total: Partial<Record<Lot, string>> = {
    hay: `${p.hay} acres of hay`, grain: `${p.grain} acres of grain`, fruit: `${p.fruit} acres of fruit`, cows: `${p.cows} cows at home`,
    tractor: `${p.tractor} ${p.tractor === 1 ? 'tractor' : 'tractors'}`, harvester: `${p.harvester} ${p.harvester === 1 ? 'harvester' : 'harvesters'}`,
  }
  const summary = [...PLOTS.filter(l => lotCount(st, p, l) > 0).map(l => total[l]), ...(range ? [`${range} cows on range`] : [])].join(', ')
  return (
    <article className={`farm ${p.id === st.current ? 'active' : ''} ${p.out ? 'out' : ''}`} style={{ '--player': p.color } as CSSProperties}
      aria-label={`${p.name}’s farm: ${p.out ? 'sold' : summary}`}>
      <header title={p.out ? undefined : summary}>
        <svg viewBox="0 0 48 44" aria-hidden="true">
          <path className="barn" d="M4 20 12 8 24 3l12 5 8 12v22H4z" /><path className="trim" d="M17 42V26h14v16M17 26l14 16M31 26 17 42M20 13h8v6h-8z" />
        </svg>
        <div><h3>{p.name}</h3><p>{p.out ? 'Sold at auction' : `${usd(netAssets(st, p))} net`}</p></div>
        {!p.out && <p className="purse">{usd(p.cash)}<small>cash</small></p>}
      </header>
      <div className="plots" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 88px))` }}>{plots.map(({ l, i }) => <span key={l + i} className={`plot p-${l}`} title={total[l]}><Icon name={l} /></span>)}</div>
    </article>
  )
}
