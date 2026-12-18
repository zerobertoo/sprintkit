import type { SignalKind } from '@sprintkit/shared'
import { ERROR_CODE } from '@sprintkit/shared'
import { isPokerRoom, type Room, type RuleResult } from './types.ts'

export function setParticipantSignal<Kind extends Room>(
  room: Kind,
  participantId: string,
  signal: SignalKind | null,
): RuleResult<Kind> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  const participant = room.participants[participantId]
  if (!participant) return { ok: false, error: ERROR_CODE.forbidden }
  if (participant.signal === signal) return { ok: true, value: room }
  return {
    ok: true,
    value: {
      ...room,
      participants: { ...room.participants, [participantId]: { ...participant, signal } },
    },
  }
}

export function setReactionsEnabled<Kind extends Room>(
  room: Kind,
  actorId: string,
  enabled: boolean,
): RuleResult<Kind> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  if (actorId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  if (room.reactionsEnabled === enabled) return { ok: true, value: room }
  return { ok: true, value: { ...room, reactionsEnabled: enabled } }
}

// A reaction is never stored: this only decides whether it may go out.
export function resolveReaction(
  room: Room,
  participantId: string,
): RuleResult<{ participantId: string }> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  if (!room.participants[participantId] || !room.reactionsEnabled) {
    return { ok: false, error: ERROR_CODE.forbidden }
  }
  return { ok: true, value: { participantId } }
}
