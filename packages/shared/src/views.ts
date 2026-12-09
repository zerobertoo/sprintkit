import type { Deck } from './decks.ts'
import type { RetroArrangeMode, RetroStickerKind } from './retro-extras.ts'
import type { RetroSong } from './song.ts'

export const ROOM_KINDS = ['poker', 'retro'] as const
export type RoomKind = (typeof ROOM_KINDS)[number]

export const RETRO_COLUMN_TONES = ['positive', 'negative', 'neutral'] as const
export type RetroColumnTone = (typeof RETRO_COLUMN_TONES)[number]

export interface RetroColumnDef {
  id: string
  title: string
  // Tells the summary which column holds strengths and which holds frictions.
  tone: RetroColumnTone
}

export const RETRO_STAGES = ['writing', 'voting', 'summary', 'discussing'] as const
export type RetroStage = (typeof RETRO_STAGES)[number]

export const RETRO_VOTE_LIMIT = 3

export type Phase = 'voting' | 'revealed'

export interface BaseParticipantView {
  id: string
  name: string
  connected: boolean
  joinedAt: number
  // Public on purpose: the avatar is how people recognize each other, and it carries no identity beyond the name.
  avatarSeed: string
}

export interface ParticipantView extends BaseParticipantView {
  hasVoted: boolean
}

export interface DistributionEntry {
  card: string
  count: number
}

export interface RoundResults {
  distribution: DistributionEntry[]
  // Null when the deck has no numeric meaning (T-shirt) or no numeric vote was cast.
  average: number | null
  median: number | null
  consensus: boolean
}

// The client counts down to endsAt, correcting its own clock with the difference to serverNow.
export interface TimerView {
  durationMs: number
  endsAt: number
  serverNow: number
}

interface RoomViewCommon {
  id: string
  // Closed to newcomers; people who are already in, or who return with their token, are not affected.
  locked: boolean
  facilitatorId: string
  viewerId: string
  timer: TimerView | null
}

interface PokerRoomViewBase extends RoomViewCommon {
  kind: 'poker'
  deck: Deck
  cards: string[]
  round: number
  participants: ParticipantView[]
  viewerVote: string | null
}

export interface VotingRoomView extends PokerRoomViewBase {
  phase: 'voting'
}

// Only a revealed room carries every vote and the round results.
export interface RevealedRoomView extends PokerRoomViewBase {
  phase: 'revealed'
  votes: Record<string, string>
  results: RoundResults
}

export type PokerRoomView = VotingRoomView | RevealedRoomView

// Stickers are always anonymous: only a count per kind and whether the viewer pasted one.
export interface RetroStickerView {
  kind: RetroStickerKind
  count: number
  mine: boolean
}

// The author is never sent for an anonymous card: authorName is null and no author id exists in this shape.
export interface RetroCardView {
  id: string
  column: string
  text: string
  authorName: string | null
  // True only for the viewer's own cards, so anonymous ones are still editable by their author.
  mine: boolean
  // Only the count and the viewer's own vote: who voted never leaves the server.
  voteCount: number
  voted: boolean
  stickers: RetroStickerView[]
  // Canvas position in lane units; a lane is one column wide.
  x: number
  y: number
  width: number
  height: number
  groupId: string | null
}

// A topic that cards are gathered under. The title is what people typed and is never translated.
export interface RetroGroupView {
  id: string
  title: string
  x: number
  y: number
}

// A draft in progress. The id is not the participant id, and an anonymous draft carries no author at all.
export interface RetroDraftView {
  id: string
  column: string
  text: string
  authorName: string | null
  mine: boolean
}

// The owner is a participant id, which is already public in the participant list, and null when nobody owns it yet.
export interface RetroActionItemView {
  id: string
  problem: string
  action: string
  ownerId: string | null
  done: boolean
  mine: boolean
}

export interface RetroRoomView extends RoomViewCommon {
  kind: 'retro'
  participants: BaseParticipantView[]
  stage: RetroStage
  columns: RetroColumnDef[]
  cards: RetroCardView[]
  groups: RetroGroupView[]
  actionItems: RetroActionItemView[]
  drafts: RetroDraftView[]
  throwsEnabled: boolean
  arrangeMode: RetroArrangeMode
  cursorsEnabled: boolean
  song: RetroSong | null
}

export type RoomView = PokerRoomView | RetroRoomView
