// Local only: open /?state to draw the game from dev/state.json, or /?state=auctionBid for one of its scenes.
// main.tsx loads this in development only, so it is never part of the deployed site.
import { useState } from 'react'
import file from '../../dev/state.json'
import { COLORS } from '../colors'
import { SPACES } from '../engine/data'
import { newGame, reduce, type State } from '../engine/engine'
import { handle, newRoom, view, type Env, type Room } from '../online/room'
import { Game } from '../ui/App'
import { tableFor } from '../ui/Online'
import type { Table } from '../ui/table'
import { Catch, Problem } from './Problem'

type Obj = Record<string, any>
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
/** Lays a scene over the base. An object laid over a list changes entries by position: { "0": { "cash": 5 } }. */
function merge(base: any, over: any): any {
  if (!isObj(over)) return over === undefined ? base : over
  const out: any = Array.isArray(base) ? [...base] : isObj(base) ? { ...base } : {}
  for (const k of Object.keys(over)) out[k] = merge(out[k], over[k])
  return out
}

interface Setup { game: State; online: boolean; you: number; away: number[]; room: Room }

/** Fills in whatever the file leaves out, and explains mistakes instead of drawing nonsense. */
function build(): Setup {
  const f = file as Obj
  const show = new URLSearchParams(location.search).get('state') || f.show || 'board'
  const scene = f.scenes?.[show]
  if (!scene) throw new Error(`There is no scene called "${show}". Try: ${Object.keys(f.scenes ?? {}).join(', ')}`)
  const g = merge(f.game, scene.game), screen = merge(f.screen, scene.screen) ?? {}
  if (!Array.isArray(g?.players) || g.players.length < 1 || g.players.length > 6) throw new Error('"players" needs a list of 1 to 6 farmers.')

  const base = newGame(g.players.map((p: Obj, i: number) => ({ name: p.name ?? `Farmer ${i + 1}`, color: COLORS[i] })), 1, g.goal)
  const known = (what: string, x: Obj, like: object) => {
    const odd = Object.keys(x).filter(k => !(k in like))
    if (odd.length) throw new Error(`${what} has an unknown field: ${odd.join(', ')}. Known fields: ${Object.keys(like).join(', ')}`)
  }
  known('"game"', g, base)
  const players = base.players.map((p, i) => {
    const x: Obj = { ...g.players[i] }
    known(`Player ${i}`, x, p)
    if (typeof x.pos === 'string') {
      const at = SPACES.findIndex(s => s.id === x.pos)
      if (at < 0) throw new Error(`Player ${i} is on "${x.pos}", which is not a space. Spaces: ${SPACES.map(s => s.id).join(', ')}`)
      x.pos = at
    }
    return { ...p, ...x }
  })
  const game: State = { ...base, current: 0, log: [], ...g, players }
  if (!players[game.current]) throw new Error(`"current" is ${game.current}, but players are numbered 0 to ${players.length - 1}.`)
  const you = screen.you ?? 0
  if (!players[you]) throw new Error(`"you" is ${you}, but players are numbered 0 to ${players.length - 1}.`)
  const room: Room = {
    ...newRoom('state-preview', Date.now()), goal: game.goal, rules: game.rules, game, offers: screen.offers ?? [], offerId: 1000, fine: screen.fine ?? null,
    seats: players.map((p, i) => ({ name: p.name, token: String(i), leftAt: 0 })),
  }
  return { game, online: screen.mode === 'online', you, away: screen.away ?? [], room }
}

function Playable({ setup, reset }: { setup: Setup; reset: () => void }) {
  const [game, setGame] = useState(setup.game)
  const [room, setRoom] = useState(setup.room)
  const [seen, setSeen] = useState(setup)
  // A saved file replaces whatever you had clicked, but leaves open dialogs alone.
  if (seen !== setup) { setSeen(setup); setGame(setup.game); setRoom(setup.room); return null }

  if (setup.online) {
    const env: Env = { now: Date.now(), absentAfter: 60_000, soldAfter: 5000, connected: i => !setup.away.includes(i), random: Math.random }
    const seat = view(room, setup.you, env)
    const table = tableFor(seat, i => seat.seats[i].awayFor, m => {
      const next = structuredClone(room)
      const refused = handle(next, setup.you, m, env)
      if (refused) console.warn('Refused:', refused)
      else setRoom(next)
    })
    return <Game st={seat.game ?? setup.game} table={{ ...table, again: reset }} quit={reset} />
  }
  const send: Table['send'] = a => setGame(s => reduce(s, a))
  return <Game st={game} quit={reset} table={{ online: null, role: () => 'own', isMe: () => true, away: () => false, send, deal: send, post: () => {}, again: reset }} />
}

export function StatePreview() {
  const [round, setRound] = useState(0)
  const [made, setMade] = useState<{ from: unknown; round: number; setup?: Setup; error?: string }>({ from: null, round: -1 })
  if (made.from !== file || made.round !== round) {
    let next: { setup?: Setup; error?: string }
    try { next = { setup: build() } } catch (e) { next = { error: (e as Error).message } }
    setMade({ from: file, round, ...next })
    return null
  }
  if (!made.setup) return <Problem text={made.error!} />
  return <Catch setup={made.setup}><Playable setup={made.setup} reset={() => setRound(round + 1)} /></Catch>
}
