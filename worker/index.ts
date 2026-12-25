import { DurableObject } from 'cloudflare:workers'
import { enter, handle, newRoom, roomId, view, type Env as RoomEnv, type Room, type ToClient, type ToServer } from '../src/online/room'

const DAY = 86_400_000
const KEEP = 30 * DAY
/** An empty lobby or finished game this old gives up its name. */
const STALE = 10 * 60_000

export default {
  async fetch(req, _env, ctx) {
    const m = new URL(req.url).pathname.match(/^\/api\/game\/([^/]+)$/)
    if (!m) return new Response('Not found', { status: 404 })
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected a WebSocket', { status: 426 })
    let id = ''
    try { id = roomId(decodeURIComponent(m[1])) } catch { /* malformed escape: rejected below */ }
    if (!id) return new Response('That game needs a name', { status: 400 })
    return ctx.exports.GameRoom.getByName(id).fetch(new Request(`https://room/${encodeURIComponent(id)}`, req))
  },
} satisfies ExportedHandler<Env>

/**
 * One object per game name. It uses the hibernation API: between messages Cloudflare can unload it while the
 * sockets stay open, which is what keeps idle games free. Never add timers or server-side pings here.
 */
export class GameRoom extends DurableObject<Env> {
  private room: Room | null = null

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Answered by Cloudflare without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<Room>('room')) ?? null
      // After a restart there may be no close event, so start the clock for anyone missing.
      this.room?.seats.forEach((s, i) => { if (!this.sockets(i).length) s.leftAt ??= Date.now() })
    })
    if (env.LOG_WAKES) console.log('[wake]', this.room?.id ?? 'new')
  }

  async fetch(req: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ id: decodeURIComponent(new URL(req.url).pathname.slice(1)), token: null })
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    if (typeof data !== 'string' || data.length > 16_384) return ws.close(1009, 'Too big')
    const { id, token } = ws.deserializeAttachment() as { id: string; token: string | null }
    let msg: ToServer
    try { msg = JSON.parse(data) } catch { return this.send(ws, { t: 'error', text: 'That did not make sense to the server.' }) }
    const env = this.roomEnv()

    if (!token) {
      const draft = structuredClone(this.room) ?? (msg?.t === 'create' ? newRoom(id, env.now) : null)
      const abandoned = draft && msg?.t === 'create' && this.idle() && env.now - draft.touched > STALE && (!draft.game || draft.game.phase === 'over')
      const room = abandoned && !draft.seats.some(s => s.token === (msg as { token: string }).token) ? newRoom(id, env.now) : draft
      const entry = enter(room, msg, env)
      if ('error' in entry) return this.send(ws, { t: 'error', text: entry.error, fatal: true })
      if ('choose' in entry) return this.send(ws, { t: 'choose', seats: entry.choose })
      const seat = room!.seats[entry.seat]
      seat.leftAt = null
      ws.serializeAttachment({ id, token: seat.token })
      return this.commit(room!)
    }

    const seat = this.room?.seats.findIndex(s => s.token === token) ?? -1
    if (seat < 0) return this.send(ws, { t: 'error', text: 'Someone else has taken over your seat.', fatal: true })
    const draft = structuredClone(this.room!)
    let refused: string | null
    try { refused = handle(draft, seat, msg, env) } catch { refused = 'That did not make sense to the server.' }
    if (refused) {
      this.send(ws, { t: 'error', text: refused })
      return this.send(ws, { t: 'room', room: view(this.room!, seat, env) })
    }
    if (msg.t === 'leave') {
      const left = draft.seats[seat]
      if (left?.token === token) left.leftAt = env.now
      for (const s of this.sockets(seat)) { s.serializeAttachment({ id, token: null }); s.close(1000, 'Left') }
    }
    await this.commit(draft)
  }

  async webSocketClose(ws: WebSocket) { await this.gone(ws) }
  async webSocketError(ws: WebSocket) { await this.gone(ws) }

  private async gone(ws: WebSocket) {
    const { token } = ws.deserializeAttachment() as { token: string | null }
    try { ws.close() } catch { /* already closed */ }
    const seat = this.room?.seats.findIndex(s => s.token === token) ?? -1
    if (!token || seat < 0 || this.sockets(seat).some(s => s !== ws)) return
    const draft = structuredClone(this.room!)
    draft.seats[seat].leftAt = Date.now()
    await this.commit(draft, ws)
  }

  /** Deletes games nobody has touched for 30 days. */
  async alarm() {
    const due = (this.room?.touched ?? 0) + KEEP
    if (Date.now() < due) return this.ctx.storage.setAlarm(due)
    for (const ws of this.ctx.getWebSockets()) ws.close(1001, 'Game expired')
    this.room = null
    await this.ctx.storage.deleteAll()
  }

  private async commit(room: Room, except?: WebSocket) {
    room.touched = Date.now()
    this.room = room
    await this.ctx.storage.put('room', room)
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(room.touched + KEEP)
    const env = this.roomEnv(except)
    room.seats.forEach((_, i) => {
      const msg: ToClient = { t: 'room', room: view(room, i, env) }
      for (const ws of this.sockets(i)) if (ws !== except) this.send(ws, msg)
    })
  }

  private sockets(seat: number): WebSocket[] {
    const token = this.room?.seats[seat]?.token
    return token ? this.ctx.getWebSockets().filter(ws => ws.readyState === WebSocket.OPEN && ws.deserializeAttachment()?.token === token) : []
  }
  private idle = () => !this.room?.seats.some((_, i) => this.sockets(i).length)
  private roomEnv(except?: WebSocket): RoomEnv {
    return {
      now: Date.now(),
      absentAfter: Number(this.env.ABSENT_SECONDS) * 1000,
      soldAfter: Number(this.env.SOLD_SECONDS) * 1000,
      connected: i => this.sockets(i).some(ws => ws !== except),
      random: () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32,
    }
  }
  private send(ws: WebSocket, msg: ToClient) {
    try { ws.send(JSON.stringify(msg)) } catch { /* it is closing; its close event will follow */ }
  }
}
