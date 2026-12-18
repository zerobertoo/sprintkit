import {
  ERROR_CODE,
  type ErrorCode,
  MAX_RETRO_ACTION_ITEMS,
  MAX_RETRO_ACTION_TEXT_LENGTH,
  MAX_RETRO_CARD_LENGTH,
  MAX_RETRO_CARDS_PER_PARTICIPANT,
  MAX_RETRO_CARDS_PER_ROOM,
  MAX_RETRO_COLUMN_TITLE_LENGTH,
  MAX_RETRO_COLUMNS,
  MAX_SONG_POSITION_MS,
  MIN_RETRO_COLUMNS,
  parseSongUrl,
  RETRO_COLUMN_TONES,
  RETRO_STAGE_RULES,
  RETRO_STAGES,
  RETRO_STICKER_KINDS,
  RETRO_VOTE_LIMIT,
  type RetroColumnDef,
  type RetroColumnTone,
  type RetroStage,
  type RetroStickerKind,
  ROOM_KIND,
  youtubeVideoIdOf,
} from '@sprintkit/shared'
import {
  isRetroRoom,
  type Participant,
  type RetroActionItem,
  type RetroCard,
  type RetroRoom,
  type Room,
  type RuleResult,
} from './types.ts'

const failure = (
  error: Extract<
    ErrorCode,
    | typeof ERROR_CODE.wrongMode
    | typeof ERROR_CODE.forbidden
    | typeof ERROR_CODE.invalidPhase
    | typeof ERROR_CODE.invalidPayload
    | typeof ERROR_CODE.roomFull
  >,
) => ({ ok: false, error }) as const

export interface CreateRetroRoomInput {
  roomId: string
  facilitatorName: string
  facilitatorId: string
  facilitatorToken: string
  columns: RetroColumnDef[]
  now: number
}

export interface AddRetroCardInput {
  cardId: string
  column: string
  text: string
  // Absent means the draft's choice, and anonymous when there is no draft.
  anonymous?: boolean
  now: number
}

export interface UpdateRetroDraftInput {
  // Used only when the participant has no draft yet; an existing draft keeps its own id.
  draftId: string
  column: string
  text: string
  anonymous: boolean
}

export function createRetroRoom(input: CreateRetroRoomInput): RetroRoom {
  const facilitator: Participant = {
    id: input.facilitatorId,
    token: input.facilitatorToken,
    name: input.facilitatorName,
    connected: true,
    joinedAt: input.now,
    avatarSeed: input.facilitatorId,
    disconnectedAt: null,
    signal: null,
    groupId: null,
  }
  return {
    id: input.roomId,
    kind: ROOM_KIND.retro,
    locked: false,
    bannedTokens: [],
    facilitatorId: facilitator.id,
    participants: { [facilitator.id]: facilitator },
    timer: null,
    emptySince: null,
    stage: 'writing',
    columns: input.columns,
    cards: [],
    actionItems: [],
    drafts: {},
    throwsEnabled: true,
    song: null,
    votes: {},
  }
}

function isValidText(text: string): boolean {
  return text.length > 0 && text.length <= MAX_RETRO_CARD_LENGTH
}

function isValidColumnTitle(title: string): boolean {
  return title.length > 0 && title.length <= MAX_RETRO_COLUMN_TITLE_LENGTH
}

// Column edits are the facilitator's, and only while people are still writing.
function checkColumnEditor(room: Room, participantId: string) {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (participantId !== room.facilitatorId) return failure(ERROR_CODE.forbidden)
  if (!RETRO_STAGE_RULES[room.stage].canAuthorCards) return failure(ERROR_CODE.invalidPhase)
  return null
}

export function addRetroColumn(
  room: Room,
  participantId: string,
  input: { columnId: string; title: string; tone?: RetroColumnTone },
): RuleResult<Room> {
  const refused = checkColumnEditor(room, participantId)
  if (refused) return refused
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)

  const title = input.title.trim()
  const tone = input.tone ?? 'neutral'
  if (
    !isValidColumnTitle(title) ||
    !RETRO_COLUMN_TONES.includes(tone) ||
    room.columns.some(({ id }) => id === input.columnId)
  ) {
    return failure(ERROR_CODE.invalidPayload)
  }
  if (room.columns.length >= MAX_RETRO_COLUMNS) return failure(ERROR_CODE.roomFull)
  return {
    ok: true,
    value: { ...room, columns: [...room.columns, { id: input.columnId, title, tone }] },
  }
}

export function renameRetroColumn(
  room: Room,
  participantId: string,
  columnId: string,
  newTitle: string,
): RuleResult<Room> {
  const refused = checkColumnEditor(room, participantId)
  if (refused) return refused
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)

  const title = newTitle.trim()
  if (!isValidColumnTitle(title) || !room.columns.some(({ id }) => id === columnId)) {
    return failure(ERROR_CODE.invalidPayload)
  }
  return {
    ok: true,
    value: {
      ...room,
      columns: room.columns.map((column) =>
        column.id === columnId ? { ...column, title } : column,
      ),
    },
  }
}

export function moveRetroColumn(
  room: Room,
  participantId: string,
  columnId: string,
  toIndex: number,
): RuleResult<Room> {
  const refused = checkColumnEditor(room, participantId)
  if (refused) return refused
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)

  const column = room.columns.find(({ id }) => id === columnId)
  if (!column || !Number.isInteger(toIndex) || toIndex < 0 || toIndex >= room.columns.length) {
    return failure(ERROR_CODE.invalidPayload)
  }
  const others = room.columns.filter(({ id }) => id !== columnId)
  others.splice(toIndex, 0, column)
  return {
    ok: true,
    value: { ...room, columns: others },
  }
}

// The cards in the column and the votes on them go with it; the last column cannot be removed.
export function removeRetroColumn(
  room: Room,
  participantId: string,
  columnId: string,
): RuleResult<Room> {
  const refused = checkColumnEditor(room, participantId)
  if (refused) return refused
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)

  if (!room.columns.some(({ id }) => id === columnId)) return failure(ERROR_CODE.invalidPayload)
  if (room.columns.length <= MIN_RETRO_COLUMNS) return failure(ERROR_CODE.invalidPayload)

  const removedCardIds = new Set(
    room.cards.filter((card) => card.column === columnId).map(({ id }) => id),
  )
  const votes = Object.fromEntries(
    Object.entries(room.votes).map(([id, list]) => [
      id,
      list.filter((voted) => !removedCardIds.has(voted)),
    ]),
  )
  const drafts = Object.fromEntries(
    Object.entries(room.drafts).filter(([, draft]) => draft.column !== columnId),
  )
  return {
    ok: true,
    value: {
      ...room,
      columns: room.columns.filter(({ id }) => id !== columnId),
      cards: room.cards.filter((card) => card.column !== columnId),
      drafts,
      votes,
    },
  }
}

export function addRetroCard(
  room: Room,
  participantId: string,
  input: AddRetroCardInput,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  const author = room.participants[participantId]
  if (!author) return failure(ERROR_CODE.forbidden)
  if (!RETRO_STAGE_RULES[room.stage].canAuthorCards) return failure(ERROR_CODE.invalidPhase)

  const text = input.text.trim()
  if (!isValidText(text) || !room.columns.some(({ id }) => id === input.column)) {
    return failure(ERROR_CODE.invalidPayload)
  }
  const ownCount = room.cards.filter((card) => card.authorId === participantId).length
  if (
    room.cards.length >= MAX_RETRO_CARDS_PER_ROOM ||
    ownCount >= MAX_RETRO_CARDS_PER_PARTICIPANT
  ) {
    return failure(ERROR_CODE.roomFull)
  }

  // Only a draft in the same column is the card being sent; one typed elsewhere is left alone.
  const draft = room.drafts[participantId]
  const sentDraft = draft?.column === input.column ? draft : undefined
  const anonymous = input.anonymous ?? sentDraft?.anonymous ?? true
  const card: RetroCard = {
    id: input.cardId,
    column: input.column,
    text,
    authorId: participantId,
    authorName: anonymous ? null : author.name,
    createdAt: input.now,
    stickers: [],
  }
  const { [participantId]: _consumedDraft, ...otherDrafts } = room.drafts
  const drafts = sentDraft ? otherDrafts : room.drafts
  return { ok: true, value: { ...room, cards: [...room.cards, card], drafts } }
}

// Blank text clears the draft, so a person who deletes what they typed stops showing as writing.
export function updateRetroDraft(
  room: Room,
  participantId: string,
  input: UpdateRetroDraftInput,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (!room.participants[participantId]) return failure(ERROR_CODE.forbidden)
  if (!RETRO_STAGE_RULES[room.stage].canAuthorCards) return failure(ERROR_CODE.invalidPhase)

  const text = input.text.trim()
  if (input.text.length > MAX_RETRO_CARD_LENGTH) return failure(ERROR_CODE.invalidPayload)
  if (!room.columns.some(({ id }) => id === input.column)) return failure(ERROR_CODE.invalidPayload)
  if (text.length === 0) return clearRetroDraft(room, participantId, input.column)

  const existing = room.drafts[participantId]
  // The id changes with the name choice or the column: a draft that showed a name must not stay recognizable once it is anonymous.
  const keepsIdentity =
    existing !== undefined &&
    existing.anonymous === input.anonymous &&
    existing.column === input.column
  if (keepsIdentity && existing.text === input.text) return { ok: true, value: room }

  const draft = {
    id: keepsIdentity ? existing.id : input.draftId,
    column: input.column,
    text: input.text,
    anonymous: input.anonymous,
  }
  return { ok: true, value: { ...room, drafts: { ...room.drafts, [participantId]: draft } } }
}

// A person has one draft but one composer per column, so clearing names the column and leaves a draft typed elsewhere.
export function clearRetroDraft(
  room: Room,
  participantId: string,
  column: string,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (!room.participants[participantId]) return failure(ERROR_CODE.forbidden)
  if (room.drafts[participantId]?.column !== column) return { ok: true, value: room }

  const { [participantId]: _clearedDraft, ...drafts } = room.drafts
  return { ok: true, value: { ...room, drafts } }
}

// Only the author edits, and only while people are still writing.
export function editRetroCard(
  room: Room,
  participantId: string,
  cardId: string,
  newText: string,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  const card = room.cards.find(({ id }) => id === cardId)
  if (!card) return failure(ERROR_CODE.invalidPayload)
  if (card.authorId !== participantId) return failure(ERROR_CODE.forbidden)
  if (!RETRO_STAGE_RULES[room.stage].canAuthorCards) return failure(ERROR_CODE.invalidPhase)

  const text = newText.trim()
  if (!isValidText(text)) return failure(ERROR_CODE.invalidPayload)
  return {
    ok: true,
    value: {
      ...room,
      cards: room.cards.map((existing) =>
        existing.id === cardId ? { ...existing, text } : existing,
      ),
    },
  }
}

// Hiding sets the name back to null instead of keeping it aside, so an anonymous card never stores one.
export function setRetroCardVisibility(
  room: Room,
  participantId: string,
  cardId: string,
  anonymous: boolean,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  const card = room.cards.find(({ id }) => id === cardId)
  if (!card) return failure(ERROR_CODE.invalidPayload)
  if (card.authorId !== participantId) return failure(ERROR_CODE.forbidden)

  const author = room.participants[participantId]
  if (!author) return failure(ERROR_CODE.forbidden)
  const authorName = anonymous ? null : author.name
  return {
    ok: true,
    value: {
      ...room,
      cards: room.cards.map((existing) =>
        existing.id === cardId ? { ...existing, authorName } : existing,
      ),
    },
  }
}

// Stickers are anonymous and allowed in both stages; one per kind per person, pasting again changes nothing.
export function setRetroSticker(
  room: Room,
  participantId: string,
  input: { cardId: string; kind: RetroStickerKind; on: boolean },
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (!room.participants[participantId]) return failure(ERROR_CODE.forbidden)
  const card = room.cards.find(({ id }) => id === input.cardId)
  if (!card || !RETRO_STICKER_KINDS.includes(input.kind)) return failure(ERROR_CODE.invalidPayload)

  const alreadyPasted = card.stickers.some(
    ({ kind, authorId }) => kind === input.kind && authorId === participantId,
  )
  if (input.on === alreadyPasted) return { ok: true, value: room }

  const stickers = input.on
    ? [...card.stickers, { kind: input.kind, authorId: participantId }]
    : card.stickers.filter(
        ({ kind, authorId }) => !(kind === input.kind && authorId === participantId),
      )
  return {
    ok: true,
    value: {
      ...room,
      cards: room.cards.map((existing) =>
        existing.id === input.cardId ? { ...existing, stickers } : existing,
      ),
    },
  }
}

export function setRetroThrowsEnabled(
  room: Room,
  participantId: string,
  enabled: boolean,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (participantId !== room.facilitatorId) return failure(ERROR_CODE.forbidden)
  if (room.throwsEnabled === enabled) return { ok: true, value: room }
  return { ok: true, value: { ...room, throwsEnabled: enabled } }
}

// A throw is never stored: this only decides whether it may go out and what name, if any, it carries.
export function resolveRetroThrow(
  room: Room,
  participantId: string,
  named: boolean,
): RuleResult<{ authorName: string | null }> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  const thrower = room.participants[participantId]
  if (!thrower || !room.throwsEnabled) return failure(ERROR_CODE.forbidden)
  return { ok: true, value: { authorName: named ? thrower.name : null } }
}

// The facilitator can also delete any card, as moderation; the votes on it go away with it.
export function deleteRetroCard(
  room: Room,
  participantId: string,
  cardId: string,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  const card = room.cards.find(({ id }) => id === cardId)
  if (!card) return failure(ERROR_CODE.invalidPayload)
  if (card.authorId !== participantId && participantId !== room.facilitatorId) {
    return failure(ERROR_CODE.forbidden)
  }

  const votes = Object.fromEntries(
    Object.entries(room.votes).map(([id, list]) => [id, list.filter((voted) => voted !== cardId)]),
  )
  return {
    ok: true,
    value: {
      ...room,
      cards: room.cards.filter(({ id }) => id !== cardId),
      votes,
    },
  }
}

export function setRetroStage(
  room: Room,
  participantId: string,
  stage: RetroStage,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (participantId !== room.facilitatorId) return failure(ERROR_CODE.forbidden)
  if (!RETRO_STAGES.includes(stage)) return failure(ERROR_CODE.invalidPayload)
  if (stage === room.stage) return { ok: true, value: room }
  const distance = Math.abs(RETRO_STAGES.indexOf(stage) - RETRO_STAGES.indexOf(room.stage))
  if (distance !== 1) return failure(ERROR_CODE.invalidPhase)
  // Nobody is writing once the meeting leaves the writing stage, so what was half typed is dropped.
  const keepsDrafts = RETRO_STAGE_RULES[stage].canAuthorCards
  return { ok: true, value: { ...room, stage, drafts: keepsDrafts ? room.drafts : {} } }
}

// Any participant can set the song (the chosen person pastes it); the facilitator can clear or replace it.
export function setRetroSong(
  room: Room,
  participantId: string,
  input: { url: string | null; title?: string; artist?: string },
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (!room.participants[participantId]) return failure(ERROR_CODE.forbidden)
  if (input.url === null) return { ok: true, value: { ...room, song: null } }
  const parsed = parseSongUrl(input.url)
  if (!parsed.ok) return failure(ERROR_CODE.invalidPayload)
  return {
    ok: true,
    value: {
      ...room,
      song: {
        url: parsed.url,
        host: parsed.host,
        title: input.title || null,
        artist: input.artist || null,
        videoId: youtubeVideoIdOf(parsed.url),
        playing: false,
        positionMs: 0,
        positionUpdatedAt: 0,
      },
    },
  }
}

// Only the facilitator drives playback, and only for a song that can be embedded.
export function setRetroSongPlayback(
  room: Room,
  participantId: string,
  input: { playing: boolean; positionMs: number },
  now: number,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (participantId !== room.facilitatorId) return failure(ERROR_CODE.forbidden)
  if (!room.song?.videoId) return failure(ERROR_CODE.invalidPayload)
  const { playing, positionMs } = input
  if (!Number.isFinite(positionMs) || positionMs < 0 || positionMs > MAX_SONG_POSITION_MS) {
    return failure(ERROR_CODE.invalidPayload)
  }
  return {
    ok: true,
    value: { ...room, song: { ...room.song, playing, positionMs, positionUpdatedAt: now } },
  }
}

export interface AddRetroActionItemInput {
  id: string
  problem: string
  action: string
  ownerId: string | null
}

export interface UpdateRetroActionItemInput {
  id: string
  problem?: string
  action?: string
  ownerId?: string | null
  done?: boolean
}

function isValidActionText(text: string): boolean {
  return text.length <= MAX_RETRO_ACTION_TEXT_LENGTH
}

// An action item needs at least a problem or an action; the owner, when set, must be in the room.
export function addRetroActionItem(
  room: Room,
  participantId: string,
  input: AddRetroActionItemInput,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (!room.participants[participantId]) return failure(ERROR_CODE.forbidden)
  const problem = input.problem.trim()
  const action = input.action.trim()
  if (!isValidActionText(problem) || !isValidActionText(action) || (!problem && !action)) {
    return failure(ERROR_CODE.invalidPayload)
  }
  if (input.ownerId !== null && !room.participants[input.ownerId])
    return failure(ERROR_CODE.invalidPayload)
  if (room.actionItems.some(({ id }) => id === input.id)) return failure(ERROR_CODE.invalidPayload)
  if (room.actionItems.length >= MAX_RETRO_ACTION_ITEMS) return failure(ERROR_CODE.roomFull)
  const item: RetroActionItem = {
    id: input.id,
    problem,
    action,
    ownerId: input.ownerId,
    done: false,
    creatorId: participantId,
  }
  return { ok: true, value: { ...room, actionItems: [...room.actionItems, item] } }
}

export function updateRetroActionItem(
  room: Room,
  participantId: string,
  input: UpdateRetroActionItemInput,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (!room.participants[participantId]) return failure(ERROR_CODE.forbidden)
  const current = room.actionItems.find(({ id }) => id === input.id)
  if (!current) return failure(ERROR_CODE.invalidPayload)

  const problem = input.problem === undefined ? current.problem : input.problem.trim()
  const action = input.action === undefined ? current.action : input.action.trim()
  if (!isValidActionText(problem) || !isValidActionText(action) || (!problem && !action)) {
    return failure(ERROR_CODE.invalidPayload)
  }
  const ownerId = input.ownerId === undefined ? current.ownerId : input.ownerId
  if (ownerId !== null && !room.participants[ownerId]) return failure(ERROR_CODE.invalidPayload)
  const next = { ...current, problem, action, ownerId, done: input.done ?? current.done }
  return {
    ok: true,
    value: {
      ...room,
      actionItems: room.actionItems.map((item) => (item.id === current.id ? next : item)),
    },
  }
}

export function deleteRetroActionItem(
  room: Room,
  participantId: string,
  id: string,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  const item = room.actionItems.find((existing) => existing.id === id)
  if (!item) return failure(ERROR_CODE.invalidPayload)
  if (item.creatorId !== participantId && participantId !== room.facilitatorId) {
    return failure(ERROR_CODE.forbidden)
  }
  return {
    ok: true,
    value: { ...room, actionItems: room.actionItems.filter((existing) => existing.id !== id) },
  }
}

// At most RETRO_VOTE_LIMIT votes per person and one per card; retracting always works while voting is open.
export function voteRetroCard(
  room: Room,
  participantId: string,
  cardId: string,
  voted: boolean,
): RuleResult<Room> {
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (!room.participants[participantId]) return failure(ERROR_CODE.forbidden)
  if (!RETRO_STAGE_RULES[room.stage].canVote) return failure(ERROR_CODE.invalidPhase)
  if (!room.cards.some(({ id }) => id === cardId)) return failure(ERROR_CODE.invalidPayload)

  const current = room.votes[participantId] ?? []
  if (voted === current.includes(cardId)) return { ok: true, value: room }
  if (voted && current.length >= RETRO_VOTE_LIMIT) return failure(ERROR_CODE.roomFull)
  const next = voted ? [...current, cardId] : current.filter((id) => id !== cardId)
  return { ok: true, value: { ...room, votes: { ...room.votes, [participantId]: next } } }
}

// Tone is only a label for the summary, so it follows the same rule as the other column edits.
export function setRetroColumnTone(
  room: Room,
  participantId: string,
  columnId: string,
  tone: RetroColumnTone,
): RuleResult<Room> {
  const refused = checkColumnEditor(room, participantId)
  if (refused) return refused
  if (!isRetroRoom(room)) return failure(ERROR_CODE.wrongMode)
  if (!RETRO_COLUMN_TONES.includes(tone) || !room.columns.some(({ id }) => id === columnId)) {
    return failure(ERROR_CODE.invalidPayload)
  }
  return {
    ok: true,
    value: {
      ...room,
      columns: room.columns.map((column) =>
        column.id === columnId ? { ...column, tone } : column,
      ),
    },
  }
}
