import type { ReactionSentEvent } from './interaction.ts'
import type { RetroThrownEvent } from './retro-extras.ts'
import type {
  AddRetroActionItemPayload,
  AddRetroCardPayload,
  AddRetroColumnPayload,
  CastVotePayload,
  ClearRetroDraftPayload,
  CreateRoomPayload,
  DeleteRetroActionItemPayload,
  DeleteRetroCardPayload,
  EditRetroCardPayload,
  ExtendTimerPayload,
  JoinRoomPayload,
  LockRoomPayload,
  MoveRetroColumnPayload,
  RemoveParticipantPayload,
  RemoveRetroColumnPayload,
  RenameRetroColumnPayload,
  RetroThrowPayload,
  SendReactionPayload,
  SendThrowPayload,
  SetCardNotePayload,
  SetDrinkPayload,
  SetGroupFinalPayload,
  SetGroupsPayload,
  SetGroupTurnPayload,
  SetParticipantGroupPayload,
  SetReactionsEnabledPayload,
  SetRetroCardVisibilityPayload,
  SetRetroColumnTonePayload,
  SetRetroSongPayload,
  SetRetroSongPlaybackPayload,
  SetRetroStagePayload,
  SetRetroStickerPayload,
  SetRetroThrowsEnabledPayload,
  SetSignalPayload,
  SetThrowsEnabledPayload,
  SetTotalEnabledPayload,
  StartTimerPayload,
  TransferFacilitatorPayload,
  UpdateRetroActionItemPayload,
  UpdateRetroDraftPayload,
  VoteRetroCardPayload,
} from './schemas.ts'
import type { ThrowThrownEvent } from './throws.ts'
import type { RoomView } from './views.ts'

export const ERROR_CODE = {
  roomNotFound: 'ROOM_NOT_FOUND',
  roomFull: 'ROOM_FULL',
  forbidden: 'FORBIDDEN',
  invalidPayload: 'INVALID_PAYLOAD',
  invalidPhase: 'INVALID_PHASE',
  rateLimited: 'RATE_LIMITED',
  unauthorized: 'UNAUTHORIZED',
  roomLocked: 'ROOM_LOCKED',
  banned: 'BANNED',
  wrongMode: 'WRONG_MODE',
  unavailable: 'UNAVAILABLE',
} as const

export type ErrorCode = (typeof ERROR_CODE)[keyof typeof ERROR_CODE]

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
  'wall-pictures:refresh': (ack: (result: Ack) => void) => void
  // No payload: the server picks the new seed, so nobody can set an arbitrary one.
  'participant:avatar:regenerate': (ack: (result: Ack) => void) => void
  'participant:drink:set': (payload: SetDrinkPayload, ack: (result: Ack) => void) => void
  'reaction:send': (payload: SendReactionPayload, ack: (result: Ack) => void) => void
  'signal:set': (payload: SetSignalPayload, ack: (result: Ack) => void) => void
  'card-note:set': (payload: SetCardNotePayload, ack: (result: Ack) => void) => void
  'reactions:set': (payload: SetReactionsEnabledPayload, ack: (result: Ack) => void) => void
  'throw:send': (payload: SendThrowPayload, ack: (result: Ack) => void) => void
  'throws:set': (payload: SetThrowsEnabledPayload, ack: (result: Ack) => void) => void
  'groups:set': (payload: SetGroupsPayload, ack: (result: Ack) => void) => void
  'participant:group:set': (payload: SetParticipantGroupPayload, ack: (result: Ack) => void) => void
  'group:turn:set': (payload: SetGroupTurnPayload, ack: (result: Ack) => void) => void
  'group:final:set': (payload: SetGroupFinalPayload, ack: (result: Ack) => void) => void
  'total:set': (payload: SetTotalEnabledPayload, ack: (result: Ack) => void) => void
  'card:next': (ack: (result: Ack) => void) => void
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
  // Ephemeral like a throw: relayed to the room and never stored, so nobody who joins later receives it.
  'reaction:sent': (event: ReactionSentEvent) => void
  // Ephemeral like a reaction. Its payload never names the sender.
  'throw:thrown': (event: ThrowThrownEvent) => void
  // Sent to a participant the facilitator removed; the server then closes that connection.
  'room:removed': () => void
  // Sent to everybody on the server: the pictures are not a room's own.
  'wall-pictures:changed': (event: { edition: number }) => void
}
