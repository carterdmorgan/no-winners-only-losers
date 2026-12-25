import type { Action } from '../engine/engine'
import type { RoomView, ToServer } from '../online/room'
import type { Deal } from './Dialogs'

/** How the screen talks to a game, whether it lives in this browser or on the server. */
export interface Table {
  /** null on a shared screen, where whoever holds the mouse plays for everyone. */
  online: RoomView | null
  /** own: your decision. cover: they are away, so you may step in. watch: wait for them. */
  role: (player: number) => 'own' | 'cover' | 'watch'
  isMe: (player: number) => boolean
  away: (player: number) => boolean
  send: (a: Action) => void
  deal: (d: Deal) => void
  post: (m: ToServer) => void
  /** Starts over once the game has ended. Missing when it is not up to you. */
  again?: () => void
}
