import type { RoomStore } from '@sprintkit/room-rules'
import type { ClientToServerEvents, ServerToClientEvents } from '@sprintkit/shared'
import type { FastifyBaseLogger } from 'fastify'
import type { Server, Socket } from 'socket.io'
import type { WallPictures } from '../wall-pictures/service.ts'
import type { KeyedMutex } from './keyed-mutex.ts'
import type { RateLimiter } from './rate-limiter.ts'
import type { TimerScheduler } from './timer-scheduler.ts'

export interface SocketData {
  session?: { roomId: string; participantId: string }
}

export type PokerServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>

export type PokerSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>

export interface SocketDependencies {
  io: PokerServer
  wallPictures: WallPictures
  store: RoomStore
  mutex: KeyedMutex
  timers: TimerScheduler
  logger: FastifyBaseLogger
  now: () => number
  revealHoldMs: number
  newRoomId: () => string
  newParticipantId: () => string
  newToken: () => string
  limits: ServerLimits
}

export interface ServerLimits {
  // Total rooms alive at once; protects memory on an open instance.
  maxRooms: number
  // Room creations per client address per window.
  createRoomLimiter: RateLimiter
  // Any event, per socket, per window.
  eventLimiter: RateLimiter
  // Live draft updates only, per socket, so typing never spends the budget of sending the card.
  draftLimiter: RateLimiter
  // Thrown objects. The two per-person ones are keyed by room and participant, not socket, so reconnecting does not refill them.
  throwCooldownLimiter: RateLimiter
  throwMinuteLimiter: RateLimiter
  // Keyed by room: many people together cannot flood one screen.
  roomThrowLimiter: RateLimiter
  // Keyed by room and target: one person cannot be pelted by the whole room, even if every thrower is within their own limits.
  seatThrowTargetLimiter: RateLimiter
  // Reactions follow the same shape as throws: two per-person limiters (room and participant, so reconnecting does not refill them) and one per room.
  reactionCooldownLimiter: RateLimiter
  reactionMinuteLimiter: RateLimiter
  roomReactionLimiter: RateLimiter
  // Signal changes, keyed like the per-person reaction limiters; each one re-sends the room state to everybody.
  signalCooldownLimiter: RateLimiter
  // When set, creating a room requires this code. Joining by link stays open.
  accessCode: string | undefined
}
