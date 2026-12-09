import type { RetroThrownEvent } from './retro-extras.ts'
import type { RetroLiveFrame } from './retro-live.ts'
import type {
  AddRetroActionItemPayload,
  AddRetroCardPayload,
  AddRetroColumnPayload,
  CastVotePayload,
  ClearRetroDraftPayload,
  CreateRoomPayload,
  DeleteRetroActionItemPayload,
  DeleteRetroCardPayload,
  DissolveRetroGroupPayload,
  EditRetroCardPayload,
  ExtendTimerPayload,
  GroupRetroCardPayload,
  JoinRoomPayload,
  LockRoomPayload,
  MoveRetroCardPayload,
  MoveRetroColumnPayload,
  MoveRetroGroupPayload,
  RemoveParticipantPayload,
  RemoveRetroColumnPayload,
  RenameRetroColumnPayload,
  RenameRetroGroupPayload,
  ResizeRetroCardPayload,
  RetroCursorPayload,
  RetroDragEndPayload,
  RetroDragPayload,
  RetroThrowPayload,
  SetRetroArrangeModePayload,
  SetRetroCardVisibilityPayload,
  SetRetroColumnTonePayload,
  SetRetroCursorsEnabledPayload,
  SetRetroSongPayload,
  SetRetroSongPlaybackPayload,
  SetRetroStagePayload,
  SetRetroStickerPayload,
  SetRetroThrowsEnabledPayload,
  StartTimerPayload,
  TransferFacilitatorPayload,
  UpdateRetroActionItemPayload,
  UpdateRetroDraftPayload,
  VoteRetroCardPayload,
} from './schemas.ts'
import type { RoomView } from './views.ts'

export const ERROR_CODES = [
  'ROOM_NOT_FOUND',
  'ROOM_FULL',
  'FORBIDDEN',
  'INVALID_PAYLOAD',
  'INVALID_PHASE',
  'RATE_LIMITED',
  'UNAUTHORIZED',
  'ROOM_LOCKED',
  'BANNED',
  'WRONG_MODE',
] as const

export type ErrorCode = (typeof ERROR_CODES)[number]

export type Ack<Data = undefined> =
  | (Data extends undefined ? { ok: true; data?: undefined } : { ok: true; data: Data })
  | { ok: false; error: ErrorCode }

export interface Session {
  roomId: string
  participantId: string
  token: string
}

export interface ClientToServerEvents {
  'room:create': (payload: CreateRoomPayload, ack: (result: Ack<Session>) => void) => void
  'room:join': (payload: JoinRoomPayload, ack: (result: Ack<Session>) => void) => void
  'vote:cast': (payload: CastVotePayload, ack: (result: Ack) => void) => void
  'round:reveal': (ack: (result: Ack) => void) => void
  'round:reset': (ack: (result: Ack) => void) => void
  'timer:start': (payload: StartTimerPayload, ack: (result: Ack) => void) => void
  'timer:extend': (payload: ExtendTimerPayload, ack: (result: Ack) => void) => void
  'timer:stop': (ack: (result: Ack) => void) => void
  'facilitator:transfer': (payload: TransferFacilitatorPayload, ack: (result: Ack) => void) => void
  'participant:remove': (payload: RemoveParticipantPayload, ack: (result: Ack) => void) => void
  'room:lock': (payload: LockRoomPayload, ack: (result: Ack) => void) => void
  // No payload: the server picks the new seed, so nobody can set an arbitrary one.
  'participant:avatar:regenerate': (ack: (result: Ack) => void) => void
  'retro:card:add': (payload: AddRetroCardPayload, ack: (result: Ack) => void) => void
  'retro:card:edit': (payload: EditRetroCardPayload, ack: (result: Ack) => void) => void
  'retro:card:delete': (payload: DeleteRetroCardPayload, ack: (result: Ack) => void) => void
  'retro:card:visibility': (
    payload: SetRetroCardVisibilityPayload,
    ack: (result: Ack) => void,
  ) => void
  'retro:sticker:set': (payload: SetRetroStickerPayload, ack: (result: Ack) => void) => void
  'retro:throw': (payload: RetroThrowPayload, ack: (result: Ack) => void) => void
  'retro:throws:set': (payload: SetRetroThrowsEnabledPayload, ack: (result: Ack) => void) => void
  'retro:draft:update': (payload: UpdateRetroDraftPayload, ack: (result: Ack) => void) => void
  'retro:draft:clear': (payload: ClearRetroDraftPayload, ack: (result: Ack) => void) => void
  'retro:column:add': (payload: AddRetroColumnPayload, ack: (result: Ack) => void) => void
  'retro:column:rename': (payload: RenameRetroColumnPayload, ack: (result: Ack) => void) => void
  'retro:column:move': (payload: MoveRetroColumnPayload, ack: (result: Ack) => void) => void
  'retro:column:remove': (payload: RemoveRetroColumnPayload, ack: (result: Ack) => void) => void
  'retro:stage:set': (payload: SetRetroStagePayload, ack: (result: Ack) => void) => void
  'retro:card:move': (payload: MoveRetroCardPayload, ack: (result: Ack) => void) => void
  'retro:card:resize': (payload: ResizeRetroCardPayload, ack: (result: Ack) => void) => void
  'retro:card:group': (payload: GroupRetroCardPayload, ack: (result: Ack) => void) => void
  'retro:group:rename': (payload: RenameRetroGroupPayload, ack: (result: Ack) => void) => void
  'retro:group:move': (payload: MoveRetroGroupPayload, ack: (result: Ack) => void) => void
  'retro:group:dissolve': (payload: DissolveRetroGroupPayload, ack: (result: Ack) => void) => void
  'retro:arrange:set': (payload: SetRetroArrangeModePayload, ack: (result: Ack) => void) => void
  'retro:cursors:set': (payload: SetRetroCursorsEnabledPayload, ack: (result: Ack) => void) => void
  // Live, fire and forget: no ack, so a dropped one costs nothing and never queues up.
  'retro:cursor': (payload: RetroCursorPayload) => void
  'retro:cursor:leave': () => void
  'retro:drag': (payload: RetroDragPayload) => void
  'retro:drag:end': (payload: RetroDragEndPayload) => void
  'retro:action:add': (payload: AddRetroActionItemPayload, ack: (result: Ack) => void) => void
  'retro:action:update': (payload: UpdateRetroActionItemPayload, ack: (result: Ack) => void) => void
  'retro:action:delete': (payload: DeleteRetroActionItemPayload, ack: (result: Ack) => void) => void
  'retro:vote': (payload: VoteRetroCardPayload, ack: (result: Ack) => void) => void
  'retro:column:tone': (payload: SetRetroColumnTonePayload, ack: (result: Ack) => void) => void
  'retro:song:set': (payload: SetRetroSongPayload, ack: (result: Ack) => void) => void
  'retro:song:playback': (payload: SetRetroSongPlaybackPayload, ack: (result: Ack) => void) => void
}

export interface ServerToClientEvents {
  'room:state': (view: RoomView) => void
  // Ephemeral: never part of the room state, so nobody who joins later receives it.
  'retro:thrown': (event: RetroThrownEvent) => void
  // Volatile and batched: a lost frame is replaced by the next one, and nothing is replayed to late joiners.
  'retro:live': (frame: RetroLiveFrame) => void
  // Sent to a participant the facilitator removed; the server then closes that connection.
  'room:removed': () => void
}
