import type { ClosedCardView, PokerRoomView } from '@sprintkit/shared'
import { isParticipantInTurn } from './group-turn.ts'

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
