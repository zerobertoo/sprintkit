import { hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'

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
  connected: number
  voted: number
}

// Disconnected people are never waited for; with groups, only the group in turn votes (nobody when no turn is open).
function countConnected({ participants, groups, activeGroupId }: CountInput): MoodCounts {
  const inGroups = groups !== undefined && groups.length > 0
  const connected = participants.filter(
    (participant) =>
      participant.connected &&
      (!inGroups || (activeGroupId != null && participant.groupId === activeGroupId)),
  )
  return { connected: connected.length, voted: connected.filter(({ hasVoted }) => hasVoted).length }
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
  [(_view, counts) => counts.connected <= 1, TABLE_MOOD.alone],
  [(_view, counts) => counts.voted > 0 && counts.voted >= counts.connected, TABLE_MOOD.allVoted],
  [(_view, counts) => counts.voted > 0, TABLE_MOOD.waiting],
  [(view) => view.round === 1, TABLE_MOOD.gathering],
]

export function tableMoodOf(view: MoodInput): TableMood {
  const counts = countConnected(view)
  return MOOD_RULES.find(([matches]) => matches(view, counts))?.[1] ?? TABLE_MOOD.voting
}
