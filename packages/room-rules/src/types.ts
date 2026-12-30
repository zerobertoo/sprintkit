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

// `positionMs` is as of `positionUpdatedAt`; the view advances it with the server clock.
export interface StoredRetroSong extends RetroSong {
  positionUpdatedAt: number
}

export interface Participant {
  id: string
  token: string
  name: string
  connected: boolean
  joinedAt: number
  avatarSeed: string
  // Poker only.
  drink?: DrinkKind
  disconnectedAt: number | null
  // Poker only.
  signal: SignalKind | null
  // Poker only.
  groupId: string | null
}

export interface StoredGroupResult {
  results: RoundResults
  // The proposal; null without a numeric median.
  value: string | null
  final: string | null
}

export interface RoundTimer {
  durationMs: number
  endsAt: number
}

interface RoomCore {
  id: string
  locked: boolean
  // Tokens of removed participants, so their tab cannot silently rejoin.
  bannedTokens: string[]
  facilitatorId: string
  participants: Record<string, Participant>
  timer: RoundTimer | null
  emptySince: number | null
}

export interface PokerRoom extends RoomCore {
  kind: typeof ROOM_KIND.poker
  deck: Deck
  // Fixed at creation.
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
  // Null while no group has the turn; if groups exist, nobody can vote then.
  activeGroupId: string | null
  groupResults: Record<string, StoredGroupResult>
  totalEnabled: boolean
  history: ClosedCardView[]
}

export interface RetroCard {
  id: string
  column: string
  text: string
  // Server only: never sent to a client.
  authorId: string
  // Null for an anonymous card, so even the stored room cannot leak the name.
  authorName: string | null
  createdAt: number
  // Server only. Stickers are anonymous, so no name is kept.
  stickers: { kind: RetroStickerKind; authorId: string }[]
}

export interface RetroActionItem {
  id: string
  problem: string
  action: string
  ownerId: string | null
  done: boolean
  // Server only.
  creatorId: string
}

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
  // Keyed by participant id.
  drafts: Record<string, RetroDraft>
  throwsEnabled: boolean
  song: StoredRetroSong | null
  // Participant id to voted card ids.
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
