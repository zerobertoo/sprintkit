export const FACILITATOR_ABSENCE_LIMIT_MS = 60_000
export const EMPTY_ROOM_TTL_MS = 2 * 60 * 60 * 1000
// Drops vanished people who never contributed, so long-lived rooms do not fill with ghosts.
export const ABSENT_PARTICIPANT_TTL_MS = 10 * 60 * 1000
