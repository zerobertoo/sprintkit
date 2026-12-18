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

type MoodInput = Pick<PokerRoomView, 'phase' | 'round' | 'participants'>

interface MoodCounts {
  connected: number
  voted: number
}

// Disconnected people never count: nobody waits for someone who is not there.
function countConnected({ participants }: Pick<PokerRoomView, 'participants'>): MoodCounts {
  const connected = participants.filter((participant) => participant.connected)
  return { connected: connected.length, voted: connected.filter(({ hasVoted }) => hasVoted).length }
}

export function missingVoterCount(view: Pick<PokerRoomView, 'participants'>): number {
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
