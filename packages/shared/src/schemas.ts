import { z } from 'zod'
import { isHttpUrl } from './card-note.ts'
import { CUSTOM_DECK, DECKS } from './decks.ts'
import { DRINK_KINDS, REACTION_KINDS, SIGNAL_KINDS } from './interaction.ts'
import {
  MAX_CARD_LENGTH,
  MAX_CARD_NOTE_LABEL_LENGTH,
  MAX_CARD_NOTE_URL_LENGTH,
  MAX_CUSTOM_CARDS,
  MAX_GROUP_NAME_LENGTH,
  MAX_GROUPS,
  MAX_NAME_LENGTH,
  MAX_RETRO_ACTION_TEXT_LENGTH,
  MAX_RETRO_CARD_LENGTH,
  MAX_RETRO_COLUMN_TITLE_LENGTH,
  MAX_RETRO_COLUMNS,
  MAX_TIMER_SECONDS,
  MIN_CUSTOM_CARDS,
  MIN_RETRO_COLUMNS,
  MIN_TIMER_SECONDS,
} from './limits.ts'
import { isValidRetroThrowPath, RETRO_STICKER_KINDS, RETRO_THROW_KINDS } from './retro-extras.ts'
import { MAX_SONG_POSITION_MS, MAX_SONG_TEXT_LENGTH, MAX_SONG_URL_LENGTH } from './song.ts'
import { THROW_AIM, THROW_KINDS } from './throws.ts'
import { RETRO_COLUMN_TONES, RETRO_STAGES, ROOM_KIND, ROOM_KINDS } from './views.ts'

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
  .refine((payload) => payload.kind === ROOM_KIND.retro || payload.deck !== undefined)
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

const throwAimSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal(THROW_AIM.table) }),
  z.object({ type: z.literal(THROW_AIM.seat), participantId: z.string().min(1).max(64) }),
])

// Nothing here says where the item starts or who sends it: the server never learns an origin.
export const sendThrowPayloadSchema = z.object({
  kind: z.enum(THROW_KINDS),
  aim: throwAimSchema,
  named: z.boolean().default(false),
})
export const setThrowsEnabledPayloadSchema = z.object({ enabled: z.boolean() })

export const sendReactionPayloadSchema = z.object({ kind: z.enum(REACTION_KINDS) })
export const setSignalPayloadSchema = z.object({ signal: z.enum(SIGNAL_KINDS).nullable() })
export const setDrinkPayloadSchema = z.object({ drink: z.enum(DRINK_KINDS) })
export const setReactionsEnabledPayloadSchema = z.object({ enabled: z.boolean() })

export const cardNoteSchema = z.object({
  label: z.string().trim().max(MAX_CARD_NOTE_LABEL_LENGTH),
  url: z.string().trim().max(MAX_CARD_NOTE_URL_LENGTH).refine(isHttpUrl),
})

export const setCardNotePayloadSchema = z.object({ note: cardNoteSchema.nullable() })

const groupIdSchema = z.string().min(1).max(64)

export const setGroupsPayloadSchema = z.object({
  groups: z
    .array(
      z.object({
        id: groupIdSchema.nullable(),
        name: z.string().trim().min(1).max(MAX_GROUP_NAME_LENGTH),
      }),
    )
    .max(MAX_GROUPS)
    .refine(
      (groups) => new Set(groups.map((group) => group.name.toLowerCase())).size === groups.length,
    ),
})

export const setParticipantGroupPayloadSchema = z.object({
  participantId: z.string().min(1).max(64).optional(),
  groupId: groupIdSchema.nullable(),
})

export const setGroupTurnPayloadSchema = z.object({ groupId: groupIdSchema.nullable() })

export const setTotalEnabledPayloadSchema = z.object({ enabled: z.boolean() })

export const setGroupFinalPayloadSchema = z.object({
  groupId: groupIdSchema,
  card: z.string().min(1).max(MAX_CARD_LENGTH),
})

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
export type SetRetroSongPlaybackPayload = z.infer<typeof setRetroSongPlaybackPayloadSchema>
export type SetRetroSongPayload = z.infer<typeof setRetroSongPayloadSchema>
export type AddRetroCardPayload = z.infer<typeof addRetroCardPayloadSchema>
export type EditRetroCardPayload = z.infer<typeof editRetroCardPayloadSchema>
export type DeleteRetroCardPayload = z.infer<typeof deleteRetroCardPayloadSchema>
export type SetRetroStickerPayload = z.infer<typeof setRetroStickerPayloadSchema>
export type RetroThrowPayload = z.infer<typeof retroThrowPayloadSchema>
export type SetRetroThrowsEnabledPayload = z.infer<typeof setRetroThrowsEnabledPayloadSchema>
export type SendThrowPayload = z.infer<typeof sendThrowPayloadSchema>
export type SetThrowsEnabledPayload = z.infer<typeof setThrowsEnabledPayloadSchema>
export type SendReactionPayload = z.infer<typeof sendReactionPayloadSchema>
export type SetSignalPayload = z.infer<typeof setSignalPayloadSchema>
export type SetDrinkPayload = z.infer<typeof setDrinkPayloadSchema>
export type SetGroupsPayload = z.infer<typeof setGroupsPayloadSchema>
export type SetParticipantGroupPayload = z.infer<typeof setParticipantGroupPayloadSchema>
export type SetGroupTurnPayload = z.infer<typeof setGroupTurnPayloadSchema>
export type SetTotalEnabledPayload = z.infer<typeof setTotalEnabledPayloadSchema>
export type SetGroupFinalPayload = z.infer<typeof setGroupFinalPayloadSchema>
export type SetCardNotePayload = z.infer<typeof setCardNotePayloadSchema>
export type SetReactionsEnabledPayload = z.infer<typeof setReactionsEnabledPayloadSchema>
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
