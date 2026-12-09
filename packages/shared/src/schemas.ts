import { z } from 'zod'
import { CUSTOM_DECK, DECKS } from './decks.ts'
import {
  MAX_CARD_LENGTH,
  MAX_CUSTOM_CARDS,
  MAX_NAME_LENGTH,
  MAX_RETRO_ACTION_TEXT_LENGTH,
  MAX_RETRO_CARD_LENGTH,
  MAX_RETRO_COLUMN_TITLE_LENGTH,
  MAX_RETRO_COLUMNS,
  MAX_RETRO_GROUP_TITLE_LENGTH,
  MAX_TIMER_SECONDS,
  MIN_CUSTOM_CARDS,
  MIN_RETRO_COLUMNS,
  MIN_TIMER_SECONDS,
} from './limits.ts'
import {
  isValidRetroThrowPath,
  RETRO_ARRANGE_MODES,
  RETRO_STICKER_KINDS,
  RETRO_THROW_KINDS,
} from './retro-extras.ts'
import { MAX_SONG_POSITION_MS, MAX_SONG_TEXT_LENGTH, MAX_SONG_URL_LENGTH } from './song.ts'
import { RETRO_COLUMN_TONES, RETRO_STAGES, ROOM_KINDS } from './views.ts'

const MAX_ROOM_ID_LENGTH = 64
const MAX_TOKEN_LENGTH = 128

export const deckSchema = z.enum(DECKS)

export const customCardsSchema = z
  .array(z.string().min(1).max(MAX_CARD_LENGTH).regex(/^\S+$/))
  .min(MIN_CUSTOM_CARDS)
  .max(MAX_CUSTOM_CARDS)
  .refine((cards) => new Set(cards).size === cards.length)

export const participantNameSchema = z.string().trim().min(1).max(MAX_NAME_LENGTH)

export const roomIdSchema = z.string().min(1).max(MAX_ROOM_ID_LENGTH)

export const tokenSchema = z.string().min(1).max(MAX_TOKEN_LENGTH)

// Only checked when the server runs with ACCESS_CODE; ignored otherwise.
export const accessCodeSchema = z.string().max(128)

export const roomKindSchema = z.enum(ROOM_KINDS)

export const retroColumnTitleSchema = z.string().trim().min(1).max(MAX_RETRO_COLUMN_TITLE_LENGTH)

export const retroColumnToneSchema = z.enum(RETRO_COLUMN_TONES)

export const retroColumnInputSchema = z.object({
  title: retroColumnTitleSchema,
  tone: retroColumnToneSchema,
})

export const createRoomPayloadSchema = z
  .object({
    name: participantNameSchema,
    // Absent means poker, the only kind before the retrospective existed.
    kind: roomKindSchema.optional(),
    // A retrospective has no deck.
    deck: deckSchema.optional(),
    customCards: customCardsSchema.optional(),
    // Titles and tones for a retrospective's columns; the server falls back to two defaults when absent.
    columns: z
      .array(retroColumnInputSchema)
      .min(MIN_RETRO_COLUMNS)
      .max(MAX_RETRO_COLUMNS)
      .optional(),
    accessCode: accessCodeSchema.optional(),
  })
  .refine((payload) => payload.kind === 'retro' || payload.deck !== undefined)
  .refine((payload) => payload.deck !== CUSTOM_DECK || payload.customCards !== undefined)

export const joinRoomPayloadSchema = z.object({
  roomId: roomIdSchema,
  name: participantNameSchema,
  token: tokenSchema.optional(),
})

// Membership in the room's deck is checked by the room rules, which know the deck.
export const castVotePayloadSchema = z.object({
  card: z.string().min(1).max(MAX_CARD_LENGTH).nullable(),
})

export const startTimerPayloadSchema = z.object({
  seconds: z.number().int().min(MIN_TIMER_SECONDS).max(MAX_TIMER_SECONDS),
})

export const extendTimerPayloadSchema = z.object({
  seconds: z.number().int().min(1).max(MAX_TIMER_SECONDS),
})

export const transferFacilitatorPayloadSchema = z.object({
  participantId: z.string().min(1).max(64),
})

export const removeParticipantPayloadSchema = z.object({
  participantId: z.string().min(1).max(64),
})

export const lockRoomPayloadSchema = z.object({
  locked: z.boolean(),
})

export const retroStageSchema = z.enum(RETRO_STAGES)

const retroCardTextSchema = z.string().trim().min(1).max(MAX_RETRO_CARD_LENGTH)
const retroCardIdSchema = z.string().min(1).max(64)

export const addRetroCardPayloadSchema = z.object({
  column: retroCardIdSchema,
  text: retroCardTextSchema,
  // Absent means anonymous, the default for every card.
  anonymous: z.boolean().optional(),
})

export const editRetroCardPayloadSchema = z.object({
  cardId: retroCardIdSchema,
  text: retroCardTextSchema,
})

export const deleteRetroCardPayloadSchema = z.object({ cardId: retroCardIdSchema })

export const setRetroStickerPayloadSchema = z.object({
  cardId: retroCardIdSchema,
  kind: z.enum(RETRO_STICKER_KINDS),
  on: z.boolean(),
})

const retroThrowPointSchema = z.object({ x: z.number(), y: z.number() })

export const retroThrowPayloadSchema = z
  .object({
    kind: z.enum(RETRO_THROW_KINDS),
    from: retroThrowPointSchema,
    to: retroThrowPointSchema,
    named: z.boolean().default(false),
  })
  .refine(({ from, to }) => isValidRetroThrowPath(from, to))

export const setRetroThrowsEnabledPayloadSchema = z.object({ enabled: z.boolean() })

// Text may be empty or blank (that clears the draft), so it is not trimmed or required here.
export const updateRetroDraftPayloadSchema = z.object({
  column: retroCardIdSchema,
  text: z.string().max(MAX_RETRO_CARD_LENGTH),
  anonymous: z.boolean(),
})

export const clearRetroDraftPayloadSchema = z.object({ column: retroCardIdSchema })

export const setRetroCardVisibilityPayloadSchema = z.object({
  cardId: retroCardIdSchema,
  anonymous: z.boolean(),
})

export const setRetroStagePayloadSchema = z.object({ stage: retroStageSchema })

const retroColumnIdSchema = z.string().min(1).max(64)

export const addRetroColumnPayloadSchema = z.object({
  title: retroColumnTitleSchema,
  tone: retroColumnToneSchema.optional(),
})

export const setRetroColumnTonePayloadSchema = z.object({
  columnId: retroColumnIdSchema,
  tone: retroColumnToneSchema,
})

export const renameRetroColumnPayloadSchema = z.object({
  columnId: retroColumnIdSchema,
  title: retroColumnTitleSchema,
})

export const moveRetroColumnPayloadSchema = z.object({
  columnId: retroColumnIdSchema,
  toIndex: z
    .number()
    .int()
    .min(0)
    .max(MAX_RETRO_COLUMNS - 1),
})

export const removeRetroColumnPayloadSchema = z.object({ columnId: retroColumnIdSchema })

export const voteRetroCardPayloadSchema = z.object({
  cardId: retroCardIdSchema,
  voted: z.boolean(),
})

export const setRetroSongPayloadSchema = z.object({
  // Null clears the song. The rules re-check the link; the schema only bounds its size.
  url: z.string().max(MAX_SONG_URL_LENGTH).nullable(),
  title: z.string().trim().max(MAX_SONG_TEXT_LENGTH).optional(),
  artist: z.string().trim().max(MAX_SONG_TEXT_LENGTH).optional(),
})

export const moveRetroCardPayloadSchema = z.strictObject({
  cardId: retroCardIdSchema,
  x: z.number().finite(),
  y: z.number().finite(),
})

export const resizeRetroCardPayloadSchema = z.strictObject({
  cardId: retroCardIdSchema,
  width: z.number().finite(),
  height: z.number().finite(),
})

export const groupRetroCardPayloadSchema = z.strictObject({
  cardId: retroCardIdSchema,
  target: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('card'), cardId: retroCardIdSchema }),
    z.strictObject({ kind: z.literal('group'), groupId: retroCardIdSchema }),
    z.strictObject({ kind: z.literal('none'), x: z.number().finite(), y: z.number().finite() }),
  ]),
})

export const renameRetroGroupPayloadSchema = z.strictObject({
  groupId: retroCardIdSchema,
  title: z.string().max(MAX_RETRO_GROUP_TITLE_LENGTH + 20),
})

export const moveRetroGroupPayloadSchema = z.strictObject({
  groupId: retroCardIdSchema,
  x: z.number().finite(),
  y: z.number().finite(),
})

export const dissolveRetroGroupPayloadSchema = z.strictObject({ groupId: retroCardIdSchema })

export const setRetroArrangeModePayloadSchema = z.strictObject({
  mode: z.enum(RETRO_ARRANGE_MODES),
})

export const setRetroCursorsEnabledPayloadSchema = z.strictObject({ enabled: z.boolean() })

const retroLiveItemSchema = z.union([
  z.strictObject({ card: retroCardIdSchema }),
  z.strictObject({ group: retroCardIdSchema }),
])

export const retroCursorPayloadSchema = z.strictObject({
  x: z.number().finite(),
  y: z.number().finite(),
})

export const retroDragPayloadSchema = z.strictObject({
  item: retroLiveItemSchema,
  x: z.number().finite(),
  y: z.number().finite(),
})

export const retroDragEndPayloadSchema = z.strictObject({ item: retroLiveItemSchema })

const retroActionTextSchema = z.string().max(MAX_RETRO_ACTION_TEXT_LENGTH + 20)

export const addRetroActionItemPayloadSchema = z.strictObject({
  problem: retroActionTextSchema,
  action: retroActionTextSchema,
  ownerId: z.string().min(1).max(64).nullable(),
})

export const updateRetroActionItemPayloadSchema = z.strictObject({
  id: retroCardIdSchema,
  problem: retroActionTextSchema.optional(),
  action: retroActionTextSchema.optional(),
  ownerId: z.string().min(1).max(64).nullable().optional(),
  done: z.boolean().optional(),
})

export const deleteRetroActionItemPayloadSchema = z.strictObject({ id: retroCardIdSchema })

export const setRetroSongPlaybackPayloadSchema = z.object({
  playing: z.boolean(),
  positionMs: z.number().finite().min(0).max(MAX_SONG_POSITION_MS),
})

export type AddRetroActionItemPayload = z.infer<typeof addRetroActionItemPayloadSchema>
export type UpdateRetroActionItemPayload = z.infer<typeof updateRetroActionItemPayloadSchema>
export type DeleteRetroActionItemPayload = z.infer<typeof deleteRetroActionItemPayloadSchema>
export type MoveRetroCardPayload = z.infer<typeof moveRetroCardPayloadSchema>
export type ResizeRetroCardPayload = z.infer<typeof resizeRetroCardPayloadSchema>
export type GroupRetroCardPayload = z.infer<typeof groupRetroCardPayloadSchema>
export type RenameRetroGroupPayload = z.infer<typeof renameRetroGroupPayloadSchema>
export type MoveRetroGroupPayload = z.infer<typeof moveRetroGroupPayloadSchema>
export type DissolveRetroGroupPayload = z.infer<typeof dissolveRetroGroupPayloadSchema>
export type SetRetroArrangeModePayload = z.infer<typeof setRetroArrangeModePayloadSchema>
export type SetRetroCursorsEnabledPayload = z.infer<typeof setRetroCursorsEnabledPayloadSchema>
export type RetroCursorPayload = z.infer<typeof retroCursorPayloadSchema>
export type RetroDragPayload = z.infer<typeof retroDragPayloadSchema>
export type RetroDragEndPayload = z.infer<typeof retroDragEndPayloadSchema>
export type SetRetroSongPlaybackPayload = z.infer<typeof setRetroSongPlaybackPayloadSchema>
export type SetRetroSongPayload = z.infer<typeof setRetroSongPayloadSchema>
export type AddRetroCardPayload = z.infer<typeof addRetroCardPayloadSchema>
export type EditRetroCardPayload = z.infer<typeof editRetroCardPayloadSchema>
export type DeleteRetroCardPayload = z.infer<typeof deleteRetroCardPayloadSchema>
export type SetRetroStickerPayload = z.infer<typeof setRetroStickerPayloadSchema>
export type RetroThrowPayload = z.infer<typeof retroThrowPayloadSchema>
export type SetRetroThrowsEnabledPayload = z.infer<typeof setRetroThrowsEnabledPayloadSchema>
export type SetRetroCardVisibilityPayload = z.infer<typeof setRetroCardVisibilityPayloadSchema>
export type UpdateRetroDraftPayload = z.infer<typeof updateRetroDraftPayloadSchema>
export type ClearRetroDraftPayload = z.infer<typeof clearRetroDraftPayloadSchema>
export type SetRetroStagePayload = z.infer<typeof setRetroStagePayloadSchema>
export type AddRetroColumnPayload = z.infer<typeof addRetroColumnPayloadSchema>
export type RenameRetroColumnPayload = z.infer<typeof renameRetroColumnPayloadSchema>
export type MoveRetroColumnPayload = z.infer<typeof moveRetroColumnPayloadSchema>
export type RemoveRetroColumnPayload = z.infer<typeof removeRetroColumnPayloadSchema>
export type SetRetroColumnTonePayload = z.infer<typeof setRetroColumnTonePayloadSchema>
export type VoteRetroCardPayload = z.infer<typeof voteRetroCardPayloadSchema>
export type RemoveParticipantPayload = z.infer<typeof removeParticipantPayloadSchema>
export type LockRoomPayload = z.infer<typeof lockRoomPayloadSchema>
export type TransferFacilitatorPayload = z.infer<typeof transferFacilitatorPayloadSchema>
export type StartTimerPayload = z.infer<typeof startTimerPayloadSchema>
export type ExtendTimerPayload = z.infer<typeof extendTimerPayloadSchema>
export type CreateRoomPayload = z.infer<typeof createRoomPayloadSchema>
export type JoinRoomPayload = z.infer<typeof joinRoomPayloadSchema>
export type CastVotePayload = z.infer<typeof castVotePayloadSchema>
