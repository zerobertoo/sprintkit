import { cardNumericValue, deckIsNumeric, type PokerRoomView } from '@sprintkit/shared'

export const STAMP_TARGET = { group: 'group', total: 'total' } as const

export type StampTarget =
  | { kind: typeof STAMP_TARGET.group; groupId: string }
  | { kind: typeof STAMP_TARGET.total }

export interface StampSnapshot {
  finals: ReadonlyMap<string, string | null>
  // Groups of the room, shown or not: the total closes only when every one of them has a final.
  groupCount: number
  hasTotal: boolean
}

export function stampSnapshotOf(
  view: Pick<PokerRoomView, 'groups' | 'groupResults' | 'totalEnabled' | 'cards'>,
): StampSnapshot {
  return {
    finals: new Map(view.groupResults.map(({ groupId, final }) => [groupId, final])),
    groupCount: view.groups.length,
    hasTotal: view.totalEnabled && deckIsNumeric(view.cards),
  }
}

function everyGroupHasFinal(snapshot: StampSnapshot): boolean {
  return (
    snapshot.groupCount > 0 &&
    snapshot.finals.size === snapshot.groupCount &&
    [...snapshot.finals.values()].every((card) => card !== null)
  )
}

// A final like "?" closes the group but leaves the total as a dash, so there is nothing to stamp.
function everyFinalIsNumber(snapshot: StampSnapshot): boolean {
  return [...snapshot.finals.values()].every(
    (card) => card !== null && cardNumericValue(card) !== null,
  )
}

/** `previous` is null on the first state, and while offline: catching up never stamps. */
export function stampsDue(previous: StampSnapshot | null, current: StampSnapshot): StampTarget[] {
  if (previous === null) return []
  const targets: StampTarget[] = []
  for (const [groupId, final] of current.finals) {
    if (final !== null && previous.finals.has(groupId) && previous.finals.get(groupId) !== final) {
      targets.push({ kind: STAMP_TARGET.group, groupId })
    }
  }
  const previousWasComplete =
    previous.groupCount > 0 && previous.finals.size === previous.groupCount
  if (
    current.hasTotal &&
    previous.groupCount === current.groupCount &&
    previousWasComplete &&
    everyGroupHasFinal(current) &&
    everyFinalIsNumber(current) &&
    !everyGroupHasFinal(previous)
  ) {
    targets.push({ kind: STAMP_TARGET.total })
  }
  return targets
}
