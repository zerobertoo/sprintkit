import type { CardNote } from './card-note.ts'
import type { Deck } from './decks.ts'
import type { RoomGroup } from './groups.ts'
import type { DrinkKind, SignalKind } from './interaction.ts'
import type { RetroStickerKind } from './retro-extras.ts'
import type { RetroSong } from './song.ts'

export const ROOM_KIND = { poker: 'poker', retro: 'retro' } as const
export const ROOM_KINDS = [ROOM_KIND.poker, ROOM_KIND.retro] as const
export type RoomKind = (typeof ROOM_KINDS)[number]

// The only place the discriminant is compared.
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
  tone: RetroColumnTone
}

export const RETRO_STAGES = ['writing', 'voting', 'summary', 'discussing'] as const
export type RetroStage = (typeof RETRO_STAGES)[number]

export const RETRO_VOTE_LIMIT = 3

// `revealing` exists only in a view: the room is already revealed, but the votes stay on the server until the countdown ends.
export const PHASE = { voting: 'voting', revealing: 'revealing', revealed: 'revealed' } as const
export type Phase = (typeof PHASE)[keyof typeof PHASE]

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
  // Public on purpose: it identifies nobody beyond the name.
  avatarSeed: string
}

export interface ParticipantView extends BaseParticipantView {
  hasVoted: boolean
  signal: SignalKind | null
  groupId: string | null
  drink?: DrinkKind
}

export interface DistributionEntry {
  card: string
  count: number
}

export interface RoundResults {
  distribution: DistributionEntry[]
  // Null without numeric votes.
  average: number | null
  median: number | null
  consensus: boolean
}

export interface GroupResultView {
  groupId: string
  results: RoundResults
  proposal: string | null
  final: string | null
  // The final when confirmed, else the proposal.
  value: string | null
}

export interface ClosedCardEntry {
  groupName: string
  // The final when confirmed, else the proposal.
  value: string | null
  confirmed: boolean
}

// A snapshot: later group renames or removals never change it.
export interface ClosedCardView {
  id: string
  cardNote: CardNote | null
  entries: ClosedCardEntry[]
  total: number | null
}

// `serverNow` lets the client correct its own clock before counting down to `endsAt`.
export interface TimerView {
  durationMs: number
  endsAt: number
  serverNow: number
}

interface RoomViewCommon {
  id: string
  // Refuses newcomers only, not members returning with their token.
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
  // Does not affect signals.
  reactionsEnabled: boolean
  throwsEnabled: boolean
  cardNote: CardNote | null
  participants: ParticipantView[]
  viewerVote: string | null
  groups: RoomGroup[]
  activeGroupId: string | null
  groupResults: GroupResultView[]
  totalEnabled: boolean
  // Null unless the total is on and every group has a numeric value.
  groupTotal: number | null
  // Oldest first.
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

export interface RevealedRoomView extends PokerRoomViewBase {
  phase: typeof PHASE.revealed
  votes: Record<string, string>
  results: RoundResults
}

export type PokerRoomView = VotingRoomView | RevealingRoomView | RevealedRoomView

// Stickers are anonymous: no author is ever sent.
export interface RetroStickerView {
  kind: RetroStickerKind
  count: number
  mine: boolean
}

// Never add an author id here: anonymous cards must stay untraceable.
export interface RetroCardView {
  id: string
  column: string
  text: string
  authorName: string | null
  // Lets authors edit their anonymous cards.
  mine: boolean
  // Who voted never leaves the server.
  voteCount: number
  voted: boolean
  stickers: RetroStickerView[]
}

// `id` is not the participant id, so an anonymous draft stays unlinkable.
export interface RetroDraftView {
  id: string
  column: string
  text: string
  authorName: string | null
  mine: boolean
}

// `ownerId` may be sent: participant ids are already public.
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
