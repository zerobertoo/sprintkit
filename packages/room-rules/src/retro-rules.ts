import {
  areCursorsActive,
  CANVAS_CARD_HEIGHT,
  CANVAS_CARD_WIDTH,
  clampCardSize,
  clampGroupToCanvas,
  clampToCanvas,
  layoutGroup,
  MAX_RETRO_ACTION_ITEMS,
  MAX_RETRO_ACTION_TEXT_LENGTH,
  MAX_RETRO_CARD_LENGTH,
  MAX_RETRO_CARDS_PER_GROUP,
  MAX_RETRO_CARDS_PER_PARTICIPANT,
  MAX_RETRO_CARDS_PER_ROOM,
  MAX_RETRO_COLUMN_TITLE_LENGTH,
  MAX_RETRO_COLUMNS,
  MAX_RETRO_GROUP_TITLE_LENGTH,
  MAX_RETRO_GROUPS,
  MAX_SONG_POSITION_MS,
  MIN_RETRO_COLUMNS,
  parseSongUrl,
  RETRO_ARRANGE_MODES,
  RETRO_COLUMN_TONES,
  RETRO_STAGE_RULES,
  RETRO_STAGES,
  RETRO_STICKER_KINDS,
  RETRO_VOTE_LIMIT,
  type RetroArrangeMode,
  type RetroColumnDef,
  type RetroColumnTone,
  type RetroStage,
  type RetroStickerKind,
  youtubeVideoIdOf,
} from '@sprintkit/shared'
import { dropUndersizedGroups, relayoutAfterColumnChange, spawnSlot } from './retro-canvas.ts'
import type {
  Participant,
  RetroActionItem,
  RetroCard,
  RetroGroup,
  RetroRoom,
  Room,
  RuleResult,
} from './types.ts'

const failure = (
  error: 'WRONG_MODE' | 'FORBIDDEN' | 'INVALID_PHASE' | 'INVALID_PAYLOAD' | 'ROOM_FULL',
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
  }
  return {
    id: input.roomId,
    kind: 'retro',
    locked: false,
    bannedTokens: [],
    facilitatorId: facilitator.id,
    participants: { [facilitator.id]: facilitator },
    timer: null,
    emptySince: null,
    stage: 'writing',
    columns: input.columns,
    cards: [],
    groups: [],
    actionItems: [],
    drafts: {},
    throwsEnabled: true,
    arrangeMode: 'everyone',
    cursorsEnabled: false,
    song: null,
    votes: {},
  }
}

function withGroupsTidied(room: RetroRoom): RetroRoom {
  const { cards, groups } = dropUndersizedGroups(room.cards, room.groups)
  return { ...room, cards, groups }
}

function layoutMembers(cards: RetroCard[], group: RetroGroup): RetroCard[] {
  let index = 0
  return cards.map((card) =>
    card.groupId === group.id ? { ...card, ...layoutGroup(group, index++) } : card,
  )
}

export type GroupTarget =
  | { kind: 'card'; cardId: string; newGroupId: string }
  | { kind: 'group'; groupId: string }
  | { kind: 'none'; x: number; y: number }

/**
 * Drop a card on another card (new group, or the group that card is in), on a group, or on empty
 * canvas (leaves its group). It only looks at the cards and the room mode, never at who wrote them.
 */
export function setRetroGroupMembership(
  room: Room,
  participantId: string,
  input: { cardId: string; target: GroupTarget },
): RuleResult<Room> {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!mayArrange(room, participantId)) return failure('FORBIDDEN')
  const card = room.cards.find(({ id }) => id === input.cardId)
  if (!card) return failure('INVALID_PAYLOAD')
  const { target } = input

  if (target.kind === 'none') {
    if (!Number.isFinite(target.x) || !Number.isFinite(target.y)) return failure('INVALID_PAYLOAD')
    const position = clampToCanvas(target, room.columns.length)
    const cards = room.cards.map((existing) =>
      existing.id === card.id ? { ...existing, ...position, groupId: null } : existing,
    )
    return { ok: true, value: withGroupsTidied({ ...room, cards }) }
  }

  let groups = room.groups
  let groupId: string
  if (target.kind === 'group') {
    if (!groups.some(({ id }) => id === target.groupId)) return failure('INVALID_PAYLOAD')
    groupId = target.groupId
  } else {
    const anchor = room.cards.find(({ id }) => id === target.cardId)
    if (!anchor || anchor.id === card.id) return failure('INVALID_PAYLOAD')
    if (anchor.groupId) {
      groupId = anchor.groupId
    } else {
      if (groups.length >= MAX_RETRO_GROUPS) return failure('ROOM_FULL')
      if (!target.newGroupId || groups.some(({ id }) => id === target.newGroupId)) {
        return failure('INVALID_PAYLOAD')
      }
      groupId = target.newGroupId
      groups = [
        ...groups,
        { id: groupId, title: '', ...clampGroupToCanvas(anchor, room.columns.length) },
      ]
    }
  }
  if (card.groupId === groupId) return { ok: true, value: room }

  const membersAfter =
    room.cards.filter((existing) => existing.groupId === groupId && existing.id !== card.id)
      .length +
    (target.kind === 'card' && !room.cards.find(({ id }) => id === target.cardId)?.groupId ? 2 : 1)
  if (membersAfter > MAX_RETRO_CARDS_PER_GROUP) return failure('ROOM_FULL')

  const joined = room.cards.map((existing) =>
    existing.id === card.id ||
    (target.kind === 'card' && existing.id === target.cardId && !existing.groupId)
      ? { ...existing, groupId }
      : existing,
  )
  const group = groups.find(({ id }) => id === groupId) as RetroGroup
  const cards = layoutMembers(joined, group)
  return { ok: true, value: withGroupsTidied({ ...room, cards, groups }) }
}

function editableGroup(room: Room, participantId: string, groupId: string) {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!mayArrange(room, participantId)) return failure('FORBIDDEN')
  if (!room.groups.some(({ id }) => id === groupId)) return failure('INVALID_PAYLOAD')
  return null
}

export function renameRetroGroup(
  room: Room,
  participantId: string,
  input: { groupId: string; title: string },
): RuleResult<Room> {
  const refused = editableGroup(room, participantId, input.groupId)
  if (refused) return refused
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  const title = input.title.trim()
  if (title.length > MAX_RETRO_GROUP_TITLE_LENGTH) return failure('INVALID_PAYLOAD')
  return {
    ok: true,
    value: {
      ...room,
      groups: room.groups.map((group) =>
        group.id === input.groupId ? { ...group, title } : group,
      ),
    },
  }
}

export function moveRetroGroup(
  room: Room,
  participantId: string,
  input: { groupId: string; x: number; y: number },
): RuleResult<Room> {
  const refused = editableGroup(room, participantId, input.groupId)
  if (refused) return refused
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!Number.isFinite(input.x) || !Number.isFinite(input.y)) return failure('INVALID_PAYLOAD')
  const group = room.groups.find(({ id }) => id === input.groupId) as RetroGroup
  const next = { ...group, ...clampGroupToCanvas(input, room.columns.length) }
  const deltaX = next.x - group.x
  const deltaY = next.y - group.y
  return {
    ok: true,
    value: {
      ...room,
      groups: room.groups.map((existing) => (existing.id === group.id ? next : existing)),
      cards: room.cards.map((card) =>
        card.groupId === group.id ? { ...card, x: card.x + deltaX, y: card.y + deltaY } : card,
      ),
    },
  }
}

export function dissolveRetroGroup(
  room: Room,
  participantId: string,
  groupId: string,
): RuleResult<Room> {
  const refused = editableGroup(room, participantId, groupId)
  if (refused) return refused
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  return {
    ok: true,
    value: {
      ...room,
      groups: room.groups.filter(({ id }) => id !== groupId),
      cards: room.cards.map((card) =>
        card.groupId === groupId ? { ...card, groupId: null } : card,
      ),
    },
  }
}

function relaidCards(
  cards: RetroCard[],
  previous: RetroColumnDef[],
  next: RetroColumnDef[],
): RetroCard[] {
  const positions = relayoutAfterColumnChange(
    cards,
    previous.map(({ id }) => id),
    next.map(({ id }) => id),
  )
  return cards.map((card, index) => ({ ...card, ...positions[index] }))
}

function isValidText(text: string): boolean {
  return text.length > 0 && text.length <= MAX_RETRO_CARD_LENGTH
}

function isValidColumnTitle(title: string): boolean {
  return title.length > 0 && title.length <= MAX_RETRO_COLUMN_TITLE_LENGTH
}

// Column edits are the facilitator's, and only while people are still writing.
function checkColumnEditor(room: Room, participantId: string) {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (participantId !== room.facilitatorId) return failure('FORBIDDEN')
  if (!RETRO_STAGE_RULES[room.stage].canAuthorCards) return failure('INVALID_PHASE')
  return null
}

export function addRetroColumn(
  room: Room,
  participantId: string,
  input: { columnId: string; title: string; tone?: RetroColumnTone },
): RuleResult<Room> {
  const refused = checkColumnEditor(room, participantId)
  if (refused) return refused
  if (room.kind !== 'retro') return failure('WRONG_MODE')

  const title = input.title.trim()
  const tone = input.tone ?? 'neutral'
  if (
    !isValidColumnTitle(title) ||
    !RETRO_COLUMN_TONES.includes(tone) ||
    room.columns.some(({ id }) => id === input.columnId)
  ) {
    return failure('INVALID_PAYLOAD')
  }
  if (room.columns.length >= MAX_RETRO_COLUMNS) return failure('ROOM_FULL')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')

  const title = newTitle.trim()
  if (!isValidColumnTitle(title) || !room.columns.some(({ id }) => id === columnId)) {
    return failure('INVALID_PAYLOAD')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')

  const column = room.columns.find(({ id }) => id === columnId)
  if (!column || !Number.isInteger(toIndex) || toIndex < 0 || toIndex >= room.columns.length) {
    return failure('INVALID_PAYLOAD')
  }
  const others = room.columns.filter(({ id }) => id !== columnId)
  others.splice(toIndex, 0, column)
  return {
    ok: true,
    value: { ...room, columns: others, cards: relaidCards(room.cards, room.columns, others) },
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')

  if (!room.columns.some(({ id }) => id === columnId)) return failure('INVALID_PAYLOAD')
  if (room.columns.length <= MIN_RETRO_COLUMNS) return failure('INVALID_PAYLOAD')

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
  const remainingColumns = room.columns.filter(({ id }) => id !== columnId)
  const remainingCards = room.cards.filter((card) => card.column !== columnId)
  const remainingGroupIds = new Set(remainingCards.map(({ groupId }) => groupId))
  return {
    ok: true,
    value: withGroupsTidied({
      ...room,
      columns: remainingColumns,
      cards: relaidCards(remainingCards, room.columns, remainingColumns),
      groups: room.groups.filter(({ id }) => remainingGroupIds.has(id)),
      drafts,
      votes,
    }),
  }
}

export function addRetroCard(
  room: Room,
  participantId: string,
  input: AddRetroCardInput,
): RuleResult<Room> {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  const author = room.participants[participantId]
  if (!author) return failure('FORBIDDEN')
  if (!RETRO_STAGE_RULES[room.stage].canAuthorCards) return failure('INVALID_PHASE')

  const text = input.text.trim()
  if (!isValidText(text) || !room.columns.some(({ id }) => id === input.column)) {
    return failure('INVALID_PAYLOAD')
  }
  const ownCount = room.cards.filter((card) => card.authorId === participantId).length
  if (
    room.cards.length >= MAX_RETRO_CARDS_PER_ROOM ||
    ownCount >= MAX_RETRO_CARDS_PER_PARTICIPANT
  ) {
    return failure('ROOM_FULL')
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
    ...spawnSlot(
      room.cards,
      room.columns.findIndex(({ id }) => id === input.column),
    ),
    width: CANVAS_CARD_WIDTH,
    height: CANVAS_CARD_HEIGHT,
    groupId: null,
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!room.participants[participantId]) return failure('FORBIDDEN')
  if (!RETRO_STAGE_RULES[room.stage].canAuthorCards) return failure('INVALID_PHASE')

  const text = input.text.trim()
  if (input.text.length > MAX_RETRO_CARD_LENGTH) return failure('INVALID_PAYLOAD')
  if (!room.columns.some(({ id }) => id === input.column)) return failure('INVALID_PAYLOAD')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!room.participants[participantId]) return failure('FORBIDDEN')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  const card = room.cards.find(({ id }) => id === cardId)
  if (!card) return failure('INVALID_PAYLOAD')
  if (card.authorId !== participantId) return failure('FORBIDDEN')
  if (!RETRO_STAGE_RULES[room.stage].canAuthorCards) return failure('INVALID_PHASE')

  const text = newText.trim()
  if (!isValidText(text)) return failure('INVALID_PAYLOAD')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  const card = room.cards.find(({ id }) => id === cardId)
  if (!card) return failure('INVALID_PAYLOAD')
  if (card.authorId !== participantId) return failure('FORBIDDEN')

  const author = room.participants[participantId]
  if (!author) return failure('FORBIDDEN')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!room.participants[participantId]) return failure('FORBIDDEN')
  const card = room.cards.find(({ id }) => id === input.cardId)
  if (!card || !RETRO_STICKER_KINDS.includes(input.kind)) return failure('INVALID_PAYLOAD')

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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (participantId !== room.facilitatorId) return failure('FORBIDDEN')
  if (room.throwsEnabled === enabled) return { ok: true, value: room }
  return { ok: true, value: { ...room, throwsEnabled: enabled } }
}

// A throw is never stored: this only decides whether it may go out and what name, if any, it carries.
export function resolveRetroThrow(
  room: Room,
  participantId: string,
  named: boolean,
): RuleResult<{ authorName: string | null }> {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  const thrower = room.participants[participantId]
  if (!thrower || !room.throwsEnabled) return failure('FORBIDDEN')
  return { ok: true, value: { authorName: named ? thrower.name : null } }
}

// The facilitator can also delete any card, as moderation; the votes on it go away with it.
export function deleteRetroCard(
  room: Room,
  participantId: string,
  cardId: string,
): RuleResult<Room> {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  const card = room.cards.find(({ id }) => id === cardId)
  if (!card) return failure('INVALID_PAYLOAD')
  if (card.authorId !== participantId && participantId !== room.facilitatorId) {
    return failure('FORBIDDEN')
  }

  const votes = Object.fromEntries(
    Object.entries(room.votes).map(([id, list]) => [id, list.filter((voted) => voted !== cardId)]),
  )
  return {
    ok: true,
    value: withGroupsTidied({
      ...room,
      cards: room.cards.filter(({ id }) => id !== cardId),
      votes,
    }),
  }
}

export function setRetroStage(
  room: Room,
  participantId: string,
  stage: RetroStage,
): RuleResult<Room> {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (participantId !== room.facilitatorId) return failure('FORBIDDEN')
  if (!RETRO_STAGES.includes(stage)) return failure('INVALID_PAYLOAD')
  if (stage === room.stage) return { ok: true, value: room }
  const distance = Math.abs(RETRO_STAGES.indexOf(stage) - RETRO_STAGES.indexOf(room.stage))
  if (distance !== 1) return failure('INVALID_PHASE')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!room.participants[participantId]) return failure('FORBIDDEN')
  if (input.url === null) return { ok: true, value: { ...room, song: null } }
  const parsed = parseSongUrl(input.url)
  if (!parsed.ok) return failure('INVALID_PAYLOAD')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (participantId !== room.facilitatorId) return failure('FORBIDDEN')
  if (!room.song?.videoId) return failure('INVALID_PAYLOAD')
  const { playing, positionMs } = input
  if (!Number.isFinite(positionMs) || positionMs < 0 || positionMs > MAX_SONG_POSITION_MS) {
    return failure('INVALID_PAYLOAD')
  }
  return {
    ok: true,
    value: { ...room, song: { ...room.song, playing, positionMs, positionUpdatedAt: now } },
  }
}

// Arranging reveals nothing: the rule looks at the room's mode and the facilitator role, never at who wrote the card.
// While people vote or read the summary the canvas holds still, so what they judge is what they see.
function mayArrange(room: RetroRoom, participantId: string): boolean {
  if (!room.participants[participantId]) return false
  if (!RETRO_STAGE_RULES[room.stage].canArrangeBoard) return false
  return room.arrangeMode === 'everyone' || participantId === room.facilitatorId
}

export function moveRetroCard(
  room: Room,
  participantId: string,
  input: { cardId: string; x: number; y: number },
): RuleResult<Room> {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!mayArrange(room, participantId)) return failure('FORBIDDEN')
  if (!Number.isFinite(input.x) || !Number.isFinite(input.y)) return failure('INVALID_PAYLOAD')
  if (!room.cards.some(({ id }) => id === input.cardId)) return failure('INVALID_PAYLOAD')
  const position = clampToCanvas(input, room.columns.length)
  // A card dragged on its own leaves its group; moving the whole group goes through moveRetroGroup.
  return {
    ok: true,
    value: withGroupsTidied({
      ...room,
      cards: room.cards.map((card) =>
        card.id === input.cardId ? { ...card, ...position, groupId: null } : card,
      ),
    }),
  }
}

export function resizeRetroCard(
  room: Room,
  participantId: string,
  input: { cardId: string; width: number; height: number },
): RuleResult<Room> {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!mayArrange(room, participantId)) return failure('FORBIDDEN')
  if (!Number.isFinite(input.width) || !Number.isFinite(input.height)) {
    return failure('INVALID_PAYLOAD')
  }
  if (!room.cards.some(({ id }) => id === input.cardId)) return failure('INVALID_PAYLOAD')
  const size = clampCardSize(input)
  return {
    ok: true,
    value: {
      ...room,
      cards: room.cards.map((card) => (card.id === input.cardId ? { ...card, ...size } : card)),
    },
  }
}

export function setRetroArrangeMode(
  room: Room,
  participantId: string,
  mode: RetroArrangeMode,
): RuleResult<Room> {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (participantId !== room.facilitatorId) return failure('FORBIDDEN')
  if (!RETRO_ARRANGE_MODES.includes(mode)) return failure('INVALID_PAYLOAD')
  return { ok: true, value: { ...room, arrangeMode: mode } }
}

export function setRetroCursorsEnabled(
  room: Room,
  participantId: string,
  enabled: boolean,
): RuleResult<Room> {
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (participantId !== room.facilitatorId) return failure('FORBIDDEN')
  return { ok: true, value: { ...room, cursorsEnabled: enabled } }
}

export function cursorsActive(room: RetroRoom): boolean {
  return areCursorsActive(room)
}

export function mayRelayLiveDrag(room: RetroRoom, participantId: string): boolean {
  return mayArrange(room, participantId)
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!room.participants[participantId]) return failure('FORBIDDEN')
  const problem = input.problem.trim()
  const action = input.action.trim()
  if (!isValidActionText(problem) || !isValidActionText(action) || (!problem && !action)) {
    return failure('INVALID_PAYLOAD')
  }
  if (input.ownerId !== null && !room.participants[input.ownerId]) return failure('INVALID_PAYLOAD')
  if (room.actionItems.some(({ id }) => id === input.id)) return failure('INVALID_PAYLOAD')
  if (room.actionItems.length >= MAX_RETRO_ACTION_ITEMS) return failure('ROOM_FULL')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!room.participants[participantId]) return failure('FORBIDDEN')
  const current = room.actionItems.find(({ id }) => id === input.id)
  if (!current) return failure('INVALID_PAYLOAD')

  const problem = input.problem === undefined ? current.problem : input.problem.trim()
  const action = input.action === undefined ? current.action : input.action.trim()
  if (!isValidActionText(problem) || !isValidActionText(action) || (!problem && !action)) {
    return failure('INVALID_PAYLOAD')
  }
  const ownerId = input.ownerId === undefined ? current.ownerId : input.ownerId
  if (ownerId !== null && !room.participants[ownerId]) return failure('INVALID_PAYLOAD')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  const item = room.actionItems.find((existing) => existing.id === id)
  if (!item) return failure('INVALID_PAYLOAD')
  if (item.creatorId !== participantId && participantId !== room.facilitatorId) {
    return failure('FORBIDDEN')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!room.participants[participantId]) return failure('FORBIDDEN')
  if (!RETRO_STAGE_RULES[room.stage].canVote) return failure('INVALID_PHASE')
  if (!room.cards.some(({ id }) => id === cardId)) return failure('INVALID_PAYLOAD')

  const current = room.votes[participantId] ?? []
  if (voted === current.includes(cardId)) return { ok: true, value: room }
  if (voted && current.length >= RETRO_VOTE_LIMIT) return failure('ROOM_FULL')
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
  if (room.kind !== 'retro') return failure('WRONG_MODE')
  if (!RETRO_COLUMN_TONES.includes(tone) || !room.columns.some(({ id }) => id === columnId)) {
    return failure('INVALID_PAYLOAD')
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
