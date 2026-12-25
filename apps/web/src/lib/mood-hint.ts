import type { PokerRoomView } from '@sprintkit/shared'
import {
  activeGroup,
  VIEWER_TURN_STATE,
  type ViewerTurnState,
  viewerTurnState,
} from './group-turn.ts'
import type { Copy } from './i18n/en.ts'
import { missingVoterCount, TABLE_MOOD, type TableMood } from './table-mood.ts'

type HintOf = (missing: number, copy: Copy) => string | null

const HINT_BY_MOOD: Record<TableMood, HintOf> = {
  [TABLE_MOOD.alone]: (_missing, copy) => copy.room.mood.alone,
  [TABLE_MOOD.gathering]: (_missing, copy) => copy.room.mood.gathering,
  [TABLE_MOOD.allVoted]: () => null,
  [TABLE_MOOD.waiting]: (missing, copy) => copy.room.mood.waiting(missing),
  [TABLE_MOOD.voting]: () => null,
  [TABLE_MOOD.revealed]: () => null,
}

export function moodHintOf(mood: TableMood, missing: number, copy: Copy): string | null {
  return HINT_BY_MOOD[mood](missing, copy)
}

type TurnView = Parameters<typeof viewerTurnState>[0] & Pick<PokerRoomView, 'facilitatorId'>

const TURN_HINT_BY_STATE: Record<
  ViewerTurnState,
  (turnGroupName: string, copy: Copy, facilitates: boolean) => string | null
> = {
  [VIEWER_TURN_STATE.noGroups]: () => null,
  [VIEWER_TURN_STATE.noTurn]: (_name, copy, facilitates) =>
    facilitates ? copy.groups.callAGroup : copy.groups.waitingForCall,
  [VIEWER_TURN_STATE.inTurn]: (name, copy) => copy.groups.turnOf(name),
  [VIEWER_TURN_STATE.waiting]: (name, copy) => copy.groups.waitingFor(name),
  [VIEWER_TURN_STATE.observer]: (name, copy, facilitates) =>
    facilitates ? copy.groups.turnOf(name) : copy.groups.observerOf(name),
}

export function turnHintOf(view: TurnView, copy: Copy): string | null {
  const facilitates = view.viewerId === view.facilitatorId
  const turnName = activeGroup(view)?.name ?? ''
  return TURN_HINT_BY_STATE[viewerTurnState(view)](turnName, copy, facilitates)
}

// The turn text comes first; a revealed round leaves the line to the verdict.
export function tableHintOf(
  view: TurnView & Parameters<typeof missingVoterCount>[0],
  mood: TableMood,
  copy: Copy,
): string | null {
  const turnHint = mood === TABLE_MOOD.revealed ? null : turnHintOf(view, copy)
  return turnHint ?? moodHintOf(mood, missingVoterCount(view), copy)
}
