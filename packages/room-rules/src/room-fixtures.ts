import { DECK_CARDS, type PresetDeck, RETRO_STAGES, type RetroStage } from '@sprintkit/shared'
import { setGroups, setParticipantGroup } from './group-rules.ts'
import { setRetroStage } from './retro-rules.ts'
import { createRoom, joinRoom } from './room-rules.ts'
import type { PokerRoom, Room, RuleResult } from './types.ts'

export const NO_REVEAL_HOLD = { now: 0, holdMs: 0 }

export function expectOk<Value>(result: RuleResult<Value>): Value {
  if (!result.ok) throw new Error(`Expected ok result, got ${result.error}`)
  return result.value
}

export function buildRoom(deck: PresetDeck = 'fibonacci', now = 1000): PokerRoom {
  return createRoom({
    roomId: 'room-1',
    deck,
    cards: DECK_CARDS[deck],
    facilitatorName: 'Ana',
    facilitatorId: 'p1',
    facilitatorToken: 't1',
    now,
  })
}

export function buildTable(deck: PresetDeck = 'fibonacci'): PokerRoom {
  return addParticipant(addParticipant(buildRoom(deck), 'Bia', 'p2', 1100), 'Caio', 'p3', 1200)
}

export function groupIdGenerator(): () => string {
  let counter = 0
  return () => `g${++counter}`
}

// Creates the groups g1 (Dev) and g2 (QA); nobody is a member yet.
export function withGroups(room: PokerRoom): PokerRoom {
  return expectOk(
    setGroups(
      room,
      'p1',
      [
        { id: null, name: 'Dev' },
        { id: null, name: 'QA' },
      ],
      groupIdGenerator(),
    ),
  )
}

// Bia is in g1 and Caio in g2; the facilitator has no group.
export function buildGroupRoomWithIds(deck: PresetDeck = 'fibonacci'): PokerRoom {
  let room = withGroups(buildTable(deck))
  room = expectOk(setParticipantGroup(room, 'p1', 'p2', 'g1'))
  return expectOk(setParticipantGroup(room, 'p1', 'p3', 'g2'))
}

// Walks forward one stage at a time, like the facilitator does, because jumping stages is refused.
export function walkToRetroStage(
  room: Room,
  facilitatorId: string,
  target: RetroStage,
): RuleResult<Room> {
  let current = room
  const steps = RETRO_STAGES.slice(1, RETRO_STAGES.indexOf(target) + 1)
  for (const stage of steps) {
    const result = setRetroStage(current, facilitatorId, stage)
    if (!result.ok) return result
    current = result.value
  }
  return { ok: true, value: current }
}

export function addParticipant<Kind extends Room>(
  room: Kind,
  name: string,
  id: string,
  now: number,
): Kind {
  return expectOk(joinRoom(room, { name, participantId: id, newToken: `t-${id}`, now })).room
}
