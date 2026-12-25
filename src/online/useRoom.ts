import { useCallback, useEffect, useRef, useState } from 'react'
import { roomId, type RoomView, type ToClient, type ToServer } from './room'

export interface Session { game: string; name: string; create: boolean; as: string }
type Entry = Extract<ToServer, { t: 'create' | 'join' | 'claim' }>

const key = (s: Pick<Session, 'game' | 'as'>) => `no-winners-only-losers-seat:${roomId(s.game)}${s.as && `:${s.as}`}`
export const hasSeat = (s: Pick<Session, 'game' | 'as'>) => { try { return !!localStorage.getItem(key(s)) } catch { return false } }
const forget = (s: Session) => { try { localStorage.removeItem(key(s)) } catch { /* nothing stored */ } }
// Not randomUUID: browsers hide it on plain http, such as a phone testing over the local network.
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
/** The private key to a seat. Whoever holds it is that farmer. */
function tokenFor(s: Session): string {
  try {
    const t = localStorage.getItem(key(s)) ?? newToken()
    localStorage.setItem(key(s), t)
    return t
  } catch { return newToken() }
}

/** Keeps one browser connected to one game, reconnecting as needed. `onOut` runs when the server turns us away. */
export function useRoom(session: Session, onOut: (why: string) => void) {
  const [room, setRoom] = useState<RoomView | null>(null)
  const [receivedAt, setReceivedAt] = useState(0)
  const [choose, setChoose] = useState<{ seat: number; name: string }[] | null>(null)
  const [live, setLive] = useState(false)
  const [notice, setNotice] = useState('')
  const ws = useRef<WebSocket | null>(null)
  const out = useRef(onOut)
  out.current = onOut

  useEffect(() => {
    const token = tokenFor(session)
    let seated = false, stopped = false, tries = 0
    let retry: ReturnType<typeof setTimeout> | undefined, pong: ReturnType<typeof setTimeout> | undefined

    const connect = () => {
      if (stopped) return
      clearTimeout(retry)
      const url = new URL(`/api/game/${encodeURIComponent(session.game)}`, location.href)
      url.protocol = url.protocol.replace('http', 'ws')
      const sock = new WebSocket(url)
      ws.current = sock
      sock.onopen = () => {
        const hello: Entry = { t: session.create && !seated ? 'create' : 'join', name: session.name, token }
        sock.send(JSON.stringify(hello))
      }
      sock.onmessage = e => {
        if (ws.current !== sock) return
        clearTimeout(pong)
        if (e.data === 'pong') return
        const m = JSON.parse(e.data) as ToClient
        if (m.t === 'room') { seated = true; tries = 0; setRoom(m.room); setReceivedAt(Date.now()); setChoose(null); setLive(true) }
        else if (m.t === 'choose') { setChoose(m.seats); setLive(true) }
        else if (m.fatal) { stopped = true; sock.close(); forget(session); out.current(m.text) }
        else setNotice(m.text)
      }
      sock.onclose = () => {
        if (ws.current !== sock || stopped) return
        clearTimeout(pong)
        setLive(false)
        if (!seated && ++tries >= 4) { stopped = true; out.current('Could not reach the game server.'); return }
        retry = setTimeout(connect, Math.min(10_000, 400 * 2 ** (seated ? tries++ : tries)))
      }
    }
    // Notices a dead connection, such as a laptop waking up. Cloudflare answers without waking the game.
    const check = () => {
      const sock = ws.current
      if (document.visibilityState !== 'visible' || !sock) return
      if (sock.readyState === WebSocket.CLOSED) { tries = 0; connect(); return }
      if (sock.readyState !== WebSocket.OPEN) return
      sock.send('ping')
      clearTimeout(pong)
      pong = setTimeout(() => {
        // A dead socket can take minutes to report closing, so give up on it here.
        ws.current = null
        sock.close()
        setLive(false)
        connect()
      }, 5000)
    }
    connect()
    const beat = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    addEventListener('online', check)
    return () => {
      stopped = true
      clearTimeout(retry); clearTimeout(pong); clearInterval(beat)
      document.removeEventListener('visibilitychange', check)
      removeEventListener('online', check)
      const sock = ws.current
      ws.current = null
      sock?.close()
    }
  }, [session])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(t)
  }, [notice])

  const post = useCallback((m: ToServer) => {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify(m))
    else setNotice('Reconnecting. Try again in a moment.')
  }, [])
  const claim = (seat: number) => post({ t: 'claim', seat, token: tokenFor(session) })
  const leave = () => { post({ t: 'leave' }); if (!room?.game) forget(session) }
  return { room, receivedAt, choose, live, notice, post, claim, leave }
}
