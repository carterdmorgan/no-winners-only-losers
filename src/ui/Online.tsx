import { useCallback, useEffect, useState } from 'react'
import { COLORS, GOALS } from '../colors'
import { LOTS } from '../engine/data'
import { tradeOpen, usd, type Bundle, type State } from '../engine/engine'
import { TITLE } from '../names'
import type { RoomView, ToServer } from '../online/room'
import { useRoom, type Session } from '../online/useRoom'
import { Game } from './App'
import { HouseRules } from './HouseRules'
import type { Table } from './table'

export type Entry = Omit<Session, 'as'>

export function Online({ session, onOut }: { session: Session; onOut: (why: string) => void }) {
  const { room, receivedAt, choose, live, notice, post, claim, leave } = useRoom(session, onOut)
  const [now, setNow] = useState(Date.now)
  const someoneAway = room?.seats.some(s => s.awayFor !== null)
  // Being away long enough unlocks buttons, and no message arrives when that moment passes.
  useEffect(() => {
    setNow(Date.now())
    if (!someoneAway) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [someoneAway, room])
  const quit = useCallback(() => { leave(); onOut('') }, [leave, onOut])

  const toast = !live && room ? 'Connection lost. Reconnecting…' : notice
  const extra = toast && <p className="toast" role="status">{toast}</p>

  if (choose) return (
    <main className="setup"><h1>{TITLE}</h1><div className="lobby">
      <h2>{session.game} has started</h2>
      <p>These farmers are away. Is one of them you, or would you like to take over?</p>
      <div className="row">{choose.map(c => <button key={c.seat} onClick={() => claim(c.seat)}><i className="dot" style={{ background: COLORS[c.seat] }} />Play as {c.name}</button>)}</div>
      <button className="quiet" onClick={() => onOut('')}>Back</button>
    </div>{extra}</main>
  )
  if (!room) return <main className="setup"><h1>{TITLE}</h1><p className="lede" role="status">Connecting to {session.game}…</p><button onClick={() => onOut('')}>Cancel</button></main>

  const host = room.host === room.you
  if (!room.game) return (
    <main className="setup"><h1>{TITLE}</h1><div className="lobby">
      <h2>{room.id}</h2>
      <p>Anyone who enters this game name can join. You can also send them the link.</p>
      <CopyLink game={room.id} />
      <ul className="seats">{room.seats.map((s, i) => (
        <li key={i}><i className="dot" style={{ background: COLORS[i] }} />{s.name}{i === room.you && ' (you)'}
          <small>{[i === room.host && 'host', s.awayFor !== null && 'offline'].filter(Boolean).join(', ')}</small></li>
      ))}</ul>
      <label className="goal">Play to
        <select value={room.goal} disabled={!host} onChange={e => post({ t: 'goal', goal: Number(e.target.value) })}>
          {GOALS.map(([g, label]) => <option key={g} value={g}>{label}</option>)}</select></label>
      <HouseRules rules={room.rules} disabled={!host} onChange={rules => post({ t: 'rules', rules })} />
      {host && <label><input type="checkbox" checked={room.locked} onChange={e => post({ t: 'lock', on: e.target.checked })} />Lock out newcomers</label>}
      <div className="row">
        {host
          ? <button className="primary" disabled={room.seats.length < 2} onClick={() => post({ t: 'start' })}>{room.seats.length < 2 ? 'Waiting for another farmer' : 'Start farming'}</button>
          : <p className="waiting">Waiting for {room.seats[room.host].name} to start.</p>}
        <button onClick={quit}>Leave</button>
      </div>
    </div>{extra}</main>
  )

  const awayFor = (i: number) => { const a = room.seats[i].awayFor; return a === null ? null : a + Math.max(0, now - receivedAt) }
  const table = tableFor(room, awayFor, post)
  return <><Game st={room.game} table={table} quit={quit} />{extra}</>
}

/** What you may do at an online table. */
export function tableFor(room: RoomView, awayFor: (seat: number) => number | null, post: (m: ToServer) => void): Table {
  return {
    online: room,
    role: i => i === room.you ? 'own' : (awayFor(i) ?? -1) >= room.absentAfter ? 'cover' : 'watch',
    isMe: i => i === room.you,
    away: i => room.seats[i].awayFor !== null,
    send: action => post({ t: 'act', v: room.v, action }),
    deal: d => post({ t: 'offer', to: d.b, give: d.give, get: d.get }),
    post,
    again: room.host === room.you ? () => post({ t: 'rematch' }) : undefined,
  }
}

function CopyLink({ game }: { game: string }) {
  const [done, setDone] = useState(false)
  const link = `${location.origin}${location.pathname}?game=${encodeURIComponent(game)}`
  const copy = async () => {
    // The clipboard is missing on plain http, so fall back to showing the link.
    try { await navigator.clipboard.writeText(link); setDone(true) } catch { prompt('Copy this link', link) }
  }
  return <button onClick={copy}>{done ? 'Link copied' : 'Copy invite link'}</button>
}

function describe(b: Bundle): string {
  const count = new Map<string, number>()
  b.options.forEach(l => count.set(`${LOTS[l].name} option`, (count.get(`${LOTS[l].name} option`) ?? 0) + 1))
  b.lots.forEach(l => {
    const label = LOTS[l].qty > 1 ? `${LOTS[l].name} (${LOTS[l].qty} ${LOTS[l].unit})` : LOTS[l].name
    count.set(label, (count.get(label) ?? 0) + 1)
  })
  const parts = [...(b.cash ? [usd(b.cash)] : []), ...[...count].map(([l, n]) => (n > 1 ? `${n} × ${l}` : l))]
  return parts.join(', ') || 'nothing'
}

/** Deals waiting for an answer, yours and theirs. */
export function Offers({ st, table }: { st: State; table: Table }) {
  const room = table.online!
  const answer = (id: number, accept: boolean): ToServer => ({ t: 'answer', id, accept })
  return <>{room.offers.map(o => {
    const mine = o.from === room.you
    const open = tradeOpen(st, o.from, o.to)
    return (
      <section className="offer" key={o.id} role="status">
        <p><b>{mine ? `Your offer to ${st.players[o.to].name}` : `${st.players[o.from].name} offers you a deal`}</b></p>
        <p>You give: {describe(mine ? o.give : o.get)}<br />You get: {describe(mine ? o.get : o.give)}</p>
        {!mine && !open && <p className="hint">You can accept once the current card is done.</p>}
        <div className="row">
          {!mine && <button className="primary" disabled={!open} onClick={() => table.post(answer(o.id, true))}>Accept</button>}
          <button onClick={() => table.post(answer(o.id, false))}>{mine ? 'Withdraw' : 'Decline'}</button>
        </div>
      </section>
    )
  })}</>
}
