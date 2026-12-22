import type { ParticipantView } from '@sprintkit/shared'
import type { Copy } from './i18n/en.ts'

export const SEAT_STATUS = {
  disconnected: 'disconnected',
  observer: 'observer',
  notInTurn: 'not-in-turn',
  voted: 'voted',
  thinking: 'thinking',
} as const
export type SeatStatus = (typeof SEAT_STATUS)[keyof typeof SEAT_STATUS]

export function seatStatusOf(
  participant: Pick<ParticipantView, 'connected' | 'groupId' | 'hasVoted'>,
  inTurn: boolean,
): SeatStatus {
  if (!participant.connected) return SEAT_STATUS.disconnected
  if (!inTurn) return participant.groupId === null ? SEAT_STATUS.observer : SEAT_STATUS.notInTurn
  return participant.hasVoted ? SEAT_STATUS.voted : SEAT_STATUS.thinking
}

export const SEAT_STATUS_TEXT: Record<SeatStatus, (copy: Copy) => string> = {
  [SEAT_STATUS.disconnected]: (copy) => copy.seat.disconnected,
  [SEAT_STATUS.observer]: (copy) => copy.groups.observer,
  [SEAT_STATUS.notInTurn]: (copy) => copy.groups.notInTurn,
  [SEAT_STATUS.voted]: (copy) => copy.seat.voted,
  [SEAT_STATUS.thinking]: (copy) => copy.seat.thinking,
}
