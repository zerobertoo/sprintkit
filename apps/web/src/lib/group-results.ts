import {
  type ClosedCardView,
  deckIsNumeric,
  type PokerRoomView,
  type RoomGroup,
} from '@sprintkit/shared'
import { isParticipantInTurn } from './group-turn.ts'

export const GROUP_VALUE_STATUS = { none: 'none', proposal: 'proposal', final: 'final' } as const
export type GroupValueStatus = (typeof GROUP_VALUE_STATUS)[keyof typeof GROUP_VALUE_STATUS]

export interface GroupResultsSummary {
  entries: Array<{ group: RoomGroup; value: string | null; status: GroupValueStatus }>
  // Null when the total is not shown at all; a null value means it is still pending.
  total: { value: number | null } | null
}

function statusOf(kept: PokerRoomView['groupResults'][number] | undefined): GroupValueStatus {
  if (!kept) return GROUP_VALUE_STATUS.none
  return kept.final === null ? GROUP_VALUE_STATUS.proposal : GROUP_VALUE_STATUS.final
}

export function groupResultsSummaryOf(
  view: Pick<PokerRoomView, 'groups' | 'groupResults' | 'cards' | 'totalEnabled' | 'groupTotal'>,
): GroupResultsSummary | null {
  if (view.groups.length === 0) return null
  const entries = view.groups.map((group) => {
    const kept = view.groupResults.find((result) => result.groupId === group.id)
    return { group, value: kept?.value ?? null, status: statusOf(kept) }
  })
  const totalShown = view.totalEnabled && deckIsNumeric(view.cards)
  return { entries, total: totalShown ? { value: view.groupTotal } : null }
}

export function missingVotersOf(
  view: Pick<PokerRoomView, 'groups' | 'activeGroupId' | 'participants'>,
  groupId: string,
): number {
  if (view.activeGroupId !== groupId) return 0
  return view.participants.filter(
    (participant) =>
      participant.connected &&
      !participant.hasVoted &&
      isParticipantInTurn({ groups: view.groups, activeGroupId: view.activeGroupId }, participant),
  ).length
}

export interface HistoryLine {
  title: string
  url: string | null
  parts: string[]
  total: string | null
}

export function historyLineOf(
  closed: ClosedCardView,
  noNoteTitle: string,
  unconfirmedText: string,
  pendingText: string,
): HistoryLine {
  const parts = closed.entries.map(({ groupName, value, confirmed }) => {
    const shown = `${groupName} ${value ?? pendingText}`
    return value !== null && !confirmed ? `${shown} (${unconfirmedText})` : shown
  })
  return {
    title: closed.cardNote?.label || closed.cardNote?.url || noNoteTitle,
    url: closed.cardNote?.url ?? null,
    parts,
    total: closed.total === null ? null : String(closed.total),
  }
}
