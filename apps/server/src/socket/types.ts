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
  // Protects memory on an open instance.
  maxRooms: number
  createRoomLimiter: RateLimiter
  eventLimiter: RateLimiter
  draftLimiter: RateLimiter
  // Per-person limiters are keyed by room and participant, not socket, so reconnecting does not refill them.
  throwCooldownLimiter: RateLimiter
  throwMinuteLimiter: RateLimiter
  // Per room: many people together cannot flood one screen.
  roomThrowLimiter: RateLimiter
  // Per room and target: one person cannot be pelted by the whole room.
  seatThrowTargetLimiter: RateLimiter
  reactionCooldownLimiter: RateLimiter
  reactionMinuteLimiter: RateLimiter
  roomReactionLimiter: RateLimiter
  // Each signal change re-sends the room state to everybody.
  signalCooldownLimiter: RateLimiter
  accessCode: string | undefined
}
