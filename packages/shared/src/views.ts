import type { CardNote } from './card-note.ts'
import type { Deck } from './decks.ts'
import type { RoomGroup } from './groups.ts'
import type { DrinkKind, SignalKind } from './interaction.ts'
import type { RetroStickerKind } from './retro-extras.ts'
import type { RetroSong } from './song.ts'

export const ROOM_KIND = { poker: 'poker', retro: 'retro' } as const
export const ROOM_KINDS = [ROOM_KIND.poker, ROOM_KIND.retro] as const
export type RoomKind = (typeof ROOM_KINDS)[number]

/** Narrows a room, or a room view, to one mode; the only place where the discriminant is compared. */
export function hasRoomKind<Subject extends { kind: RoomKind }, Kind extends RoomKind>(
  subject: Subject,
  kind: Kind,
): subject is Extract<Subject, { kind: Kind }> {
  return subject.kind === kind
}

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

// `revealing` exists only in a view: the room is already revealed, but the votes stay on the server until the countdown ends.
export const PHASE = { voting: 'voting', revealing: 'revealing', revealed: 'revealed' } as const
export type Phase = (typeof PHASE)[keyof typeof PHASE]

/** Narrows a poker view to one phase, so a revealed view can be read for its votes and results. */
export function hasPhase<View extends { phase: Phase }, Wanted extends Phase>(
  view: View,
  phase: Wanted,
): view is Extract<View, { phase: Wanted }> {
  return view.phase === phase
}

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
  // Says nothing about the vote: a raised hand, a request for context or for more time.
  signal: SignalKind | null
  groupId: string | null
  // Absent until the person picks one.
  drink?: DrinkKind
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

export interface GroupResultView {
  groupId: string
  results: RoundResults
  // The group's median rounded up to a card of the deck; null when the deck is not numeric or no numeric vote was cast.
  proposal: string | null
  // The card the facilitator confirmed for the group; null until then.
  final: string | null
  // What the total sums: the final when confirmed, else the proposal.
  value: string | null
}

export interface ClosedCardEntry {
  groupName: string
  // The final when confirmed, else the proposal; null when the group had no result or no numeric median.
  value: string | null
  confirmed: boolean
}

// A snapshot taken by "New card": later renames or removals of groups never change it.
export interface ClosedCardView {
  id: string
  cardNote: CardNote | null
  entries: ClosedCardEntry[]
  total: number | null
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
  kind: typeof ROOM_KIND.poker
  deck: Deck
  cards: string[]
  round: number
  // Facilitator switch: when off, nobody can send a reaction (signals are not affected).
  reactionsEnabled: boolean
  // Facilitator switch: when off, nobody can throw anything at the table or at a seat.
  throwsEnabled: boolean
  cardNote: CardNote | null
  participants: ParticipantView[]
  viewerVote: string | null
  groups: RoomGroup[]
  activeGroupId: string | null
  groupResults: GroupResultView[]
  totalEnabled: boolean
  // Non-null only when the total is on, the deck is numeric and every group (at least one) has a numeric value.
  groupTotal: number | null
  // Closed cards of this room, oldest first.
  history: ClosedCardView[]
}

export interface VotingRoomView extends PokerRoomViewBase {
  phase: typeof PHASE.voting
}

export const REVEAL_COUNTDOWN_STEPS = 3
export const REVEAL_COUNTDOWN_STEP_MS = 800
export const REVEAL_COUNTDOWN_MS = REVEAL_COUNTDOWN_STEPS * REVEAL_COUNTDOWN_STEP_MS

export interface RevealCountdownView {
  endsAt: number
  serverNow: number
}

export interface RevealingRoomView extends PokerRoomViewBase {
  phase: typeof PHASE.revealing
  reveal: RevealCountdownView
}

// Only a revealed room carries every vote and the round results.
export interface RevealedRoomView extends PokerRoomViewBase {
  phase: typeof PHASE.revealed
  votes: Record<string, string>
  results: RoundResults
}

export type PokerRoomView = VotingRoomView | RevealingRoomView | RevealedRoomView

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
  kind: typeof ROOM_KIND.retro
  participants: BaseParticipantView[]
  stage: RetroStage
  columns: RetroColumnDef[]
  cards: RetroCardView[]
  actionItems: RetroActionItemView[]
  drafts: RetroDraftView[]
  throwsEnabled: boolean
  song: RetroSong | null
}

export type RoomView = PokerRoomView | RetroRoomView
