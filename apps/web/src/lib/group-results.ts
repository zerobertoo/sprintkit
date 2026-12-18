import { deckIsNumeric, type PokerRoomView, type RoomGroup } from '@sprintkit/shared'

export interface GroupResultsSummary {
  entries: Array<{ group: RoomGroup; value: string | null }>
  // Null when the total is not shown at all; a null value means it is still pending.
  total: { value: number | null } | null
}

export function groupResultsSummaryOf(
  view: Pick<PokerRoomView, 'groups' | 'groupResults' | 'cards' | 'totalEnabled' | 'groupTotal'>,
): GroupResultsSummary | null {
  if (view.groups.length === 0) return null
  const entries = view.groups.map((group) => ({
    group,
    value: view.groupResults.find((kept) => kept.groupId === group.id)?.value ?? null,
  }))
  const totalShown = view.totalEnabled && deckIsNumeric(view.cards)
  return { entries, total: totalShown ? { value: view.groupTotal } : null }
}
