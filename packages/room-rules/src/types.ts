import {
  type CardNote,
  type ClosedCardView,
  type Deck,
  type DrinkKind,
  type ErrorCode,
  hasRoomKind,
  type Phase,
  type RetroColumnDef,
  type RetroSong,
  type RetroStage,
  type RetroStickerKind,
  ROOM_KIND,
  type RoomGroup,
  type RoundResults,
  type SignalKind,
} from '@sprintkit/shared'

// The room keeps where the song was at `positionUpdatedAt`; the view advances it with the server clock.
export interface StoredRetroSong extends RetroSong {
  positionUpdatedAt: number
}

export interface Participant {
  id: string
  token: string
  name: string
  connected: boolean
  joinedAt: number
  // Drives the generated avatar. It starts as the id and changes only when the person asks for another face.
  avatarSeed: string
  // Poker only; absent until the person picks one.
  drink?: DrinkKind
  // Needed to apply the 60 s facilitator absence rule.
  disconnectedAt: number | null
  // Poker only; always null in a retro room. Cleared when the round is reset.
  signal: SignalKind | null
  // Poker only; null while the person belongs to no group.
  groupId: string | null
}

// Kept when a group's turn is revealed, so the table can show every group's result side by side.
export interface StoredGroupResult {
  results: RoundResults
  // The proposal: null when the votes had no numeric median (only coffee or non-numeric cards).
  value: string | null
  // Confirmed by the facilitator; a new reveal of the group clears it.
  final: string | null
}

export interface RoundTimer {
  durationMs: number
  endsAt: number
}

interface RoomCore {
  id: string
  locked: boolean
  // Tokens of removed participants: a returning tab with one of them is refused instead of silently rejoining.
  bannedTokens: string[]
  facilitatorId: string
  participants: Record<string, Participant>
  timer: RoundTimer | null
  emptySince: number | null
}

export interface PokerRoom extends RoomCore {
  kind: typeof ROOM_KIND.poker
  deck: Deck
  // The cards in play, fixed at creation: a preset's list or the facilitator's own.
  cards: string[]
  phase: Phase
  revealsAt: number | null
  round: number
  votes: Record<string, string>
  reactionsEnabled: boolean
  throwsEnabled: boolean
  // Lives on the room, not the round: the same card can be estimated twice, so a reset keeps it.
  cardNote: CardNote | null
  groups: RoomGroup[]
  // The group whose turn it is; null means everyone votes together.
  activeGroupId: string | null
  groupResults: Record<string, StoredGroupResult>
  totalEnabled: boolean
  history: ClosedCardView[]
}

export interface RetroCard {
  id: string
  column: string
  text: string
  // Kept so people can edit and delete their own cards; never sent to a client for an anonymous card.
  authorId: string
  // Null for an anonymous card, so even the stored name cannot leak it.
  authorName: string | null
  createdAt: number
  // Server only: enforces one sticker per kind per person. Stickers are always anonymous, so no name is kept.
  stickers: { kind: RetroStickerKind; authorId: string }[]
}

export interface RetroActionItem {
  id: string
  problem: string
  action: string
  ownerId: string | null
  done: boolean
  // Server only: lets the creator delete their own item.
  creatorId: string
}

// What a participant is typing before sending it. Never persisted and never a card, so it has no author fields.
export interface RetroDraft {
  id: string
  column: string
  text: string
  anonymous: boolean
}

export interface RetroRoom extends RoomCore {
  kind: typeof ROOM_KIND.retro
  stage: RetroStage
  columns: RetroColumnDef[]
  cards: RetroCard[]
  actionItems: RetroActionItem[]
  // Participant id to their single draft in progress.
  drafts: Record<string, RetroDraft>
  throwsEnabled: boolean
  song: StoredRetroSong | null
  // Participant id to the card ids they voted for, at most RETRO_VOTE_LIMIT and one per card.
  votes: Record<string, string[]>
}

export type Room = PokerRoom | RetroRoom

export function isPokerRoom(room: Room): room is PokerRoom {
  return hasRoomKind(room, ROOM_KIND.poker)
}

export function isRetroRoom(room: Room): room is RetroRoom {
  return hasRoomKind(room, ROOM_KIND.retro)
}

export interface RoomStore {
  get(id: string): Promise<Room | null>
  save(room: Room): Promise<void>
  delete(id: string): Promise<void>
  list(): Promise<Room[]>
}

export type RuleResult<Value> = { ok: true; value: Value } | { ok: false; error: ErrorCode }
