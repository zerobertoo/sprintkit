import type { SignalKind } from '@sprintkit/shared'
import type { Room, RuleResult } from './types.ts'

export function setParticipantSignal<Kind extends Room>(
  room: Kind,
  participantId: string,
  signal: SignalKind | null,
): RuleResult<Kind> {
  if (room.kind !== 'poker') return { ok: false, error: 'WRONG_MODE' }
  const participant = room.participants[participantId]
  if (!participant) return { ok: false, error: 'FORBIDDEN' }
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
  if (room.kind !== 'poker') return { ok: false, error: 'WRONG_MODE' }
  if (actorId !== room.facilitatorId) return { ok: false, error: 'FORBIDDEN' }
  if (room.reactionsEnabled === enabled) return { ok: true, value: room }
  return { ok: true, value: { ...room, reactionsEnabled: enabled } }
}

// A reaction is never stored: this only decides whether it may go out.
export function resolveReaction(
  room: Room,
  participantId: string,
): RuleResult<{ participantId: string }> {
  if (room.kind !== 'poker') return { ok: false, error: 'WRONG_MODE' }
  if (!room.participants[participantId] || !room.reactionsEnabled) {
    return { ok: false, error: 'FORBIDDEN' }
  }
  return { ok: true, value: { participantId } }
}
