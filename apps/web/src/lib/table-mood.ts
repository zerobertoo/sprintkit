import { hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'
import { isParticipantInTurn } from './group-turn.ts'

export const TABLE_MOOD = {
  revealed: 'revealed',
  alone: 'alone',
  allVoted: 'allVoted',
  waiting: 'waiting',
  gathering: 'gathering',
  voting: 'voting',
} as const

export type TableMood = (typeof TABLE_MOOD)[keyof typeof TABLE_MOOD]

type CountInput = Pick<PokerRoomView, 'participants'> &
  Partial<Pick<PokerRoomView, 'groups' | 'activeGroupId'>>

type MoodInput = Pick<PokerRoomView, 'phase' | 'round'> & CountInput

interface MoodCounts {
  // Everyone connected: decides whether the table is alone.
  seated: number
  // Those who can vote now: the group in turn when groups are in use (nobody without a turn), else everyone.
  connected: number
  voted: number
}

// Disconnected people are never waited for.
function countConnected({
  participants,
  groups = [],
  activeGroupId = null,
}: CountInput): MoodCounts {
  const seated = participants.filter((participant) => participant.connected)
  const voters = seated.filter((participant) =>
    isParticipantInTurn({ groups, activeGroupId }, participant),
  )
  return {
    seated: seated.length,
    connected: voters.length,
    voted: voters.filter(({ hasVoted }) => hasVoted).length,
  }
}

export function turnVoteCounts(view: CountInput): { voted: number; connected: number } {
  const { voted, connected } = countConnected(view)
  return { voted, connected }
}

// Disconnected voters still count: their vote is in the round and Reveal has to stay available.
export function nobodyVotedInTurn(view: CountInput): boolean {
  const { groups = [], activeGroupId = null } = view
  return !view.participants.some(
    (participant) =>
      participant.hasVoted && isParticipantInTurn({ groups, activeGroupId }, participant),
  )
}

export function missingVoterCount(view: CountInput): number {
  const { connected, voted } = countConnected(view)
  return connected - voted
}

// Ordered: the first rule that matches wins.
const MOOD_RULES: ReadonlyArray<
  readonly [(view: MoodInput, counts: MoodCounts) => boolean, TableMood]
> = [
  [(view) => hasPhase(view, PHASE.revealed), TABLE_MOOD.revealed],
  [(_view, counts) => counts.seated <= 1, TABLE_MOOD.alone],
  [(_view, counts) => counts.voted > 0 && counts.voted >= counts.connected, TABLE_MOOD.allVoted],
  [(_view, counts) => counts.voted > 0, TABLE_MOOD.waiting],
  [(view) => view.round === 1, TABLE_MOOD.gathering],
]

export function tableMoodOf(view: MoodInput): TableMood {
  const counts = countConnected(view)
  return MOOD_RULES.find(([matches]) => matches(view, counts))?.[1] ?? TABLE_MOOD.voting
}
