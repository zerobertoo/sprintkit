import { MAX_NAME_LENGTH, MAX_PARTICIPANTS_PER_ROOM } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  ABSENT_PARTICIPANT_TTL_MS,
  EMPTY_ROOM_TTL_MS,
  FACILITATOR_ABSENCE_LIMIT_MS,
} from './constants.ts'
import { openGroupTurn, setGroups, setParticipantGroup } from './group-rules.ts'
import { calculateResults } from './results.ts'
import { createRetroRoom, updateRetroDraft } from './retro-rules.ts'
import { addParticipant, buildRoom, expectOk, NO_REVEAL_HOLD } from './room-fixtures.ts'
import {
  castVote,
  disconnectParticipant,
  expireTimerIfDue,
  extendTimer,
  isRoomExpired,
  joinRoom,
  promoteFacilitatorIfAbsent,
  pruneAbsentParticipants,
  releaseRevealIfDue,
  removeParticipant,
  resetRound,
  revealRound,
  startTimer,
  stopTimer,
  transferFacilitator,
} from './room-rules.ts'
import type { RetroRoom } from './types.ts'

describe('createRoom', () => {
  it('starts in round 1, voting, with the creator as connected facilitator', () => {
    const room = buildRoom('tshirt')
    expect(room.deck).toBe('tshirt')
    expect(room.phase).toBe('voting')
    expect(room.round).toBe(1)
    expect(room.facilitatorId).toBe('p1')
    expect(room.participants.p1?.connected).toBe(true)
    expect(room.votes).toEqual({})
    expect(room.emptySince).toBeNull()
  })
})

describe('joinRoom', () => {
  it('adds a new participant with the given id and token', () => {
    const outcome = expectOk(
      joinRoom(buildRoom(), { name: 'Bia', participantId: 'p2', newToken: 't2', now: 2000 }),
    )
    expect(outcome.participantId).toBe('p2')
    expect(outcome.token).toBe('t2')
    expect(outcome.room.participants.p2).toMatchObject({
      name: 'Bia',
      connected: true,
      joinedAt: 2000,
    })
  })

  it('numbers repeated names, ignoring case', () => {
    let room = buildRoom()
    room = addParticipant(room, 'ana', 'p2', 2000)
    room = addParticipant(room, 'Ana', 'p3', 3000)
    expect(room.participants.p2?.name).toBe('ana 2')
    expect(room.participants.p3?.name).toBe('Ana 3')
  })

  it('keeps numbered names within the name limit', () => {
    const longName = 'x'.repeat(MAX_NAME_LENGTH)
    let room = buildRoom()
    room = addParticipant(room, longName, 'p2', 2000)
    room = addParticipant(room, longName, 'p3', 3000)
    const numbered = room.participants.p3?.name ?? ''
    expect(numbered.length).toBeLessThanOrEqual(MAX_NAME_LENGTH)
    expect(numbered.endsWith(' 2')).toBe(true)
  })

  it('rejects a new participant when the room is full', () => {
    let room = buildRoom()
    for (let index = 2; index <= MAX_PARTICIPANTS_PER_ROOM; index++) {
      room = addParticipant(room, `User ${index}`, `p${index}`, 1000 + index)
    }
    const result = joinRoom(room, {
      name: 'Late',
      participantId: 'late',
      newToken: 'tl',
      now: 9000,
    })
    expect(result).toEqual({ ok: false, error: 'ROOM_FULL' })
  })

  it('does not count disconnected participants against the room limit', () => {
    let room = buildRoom()
    for (let index = 2; index <= MAX_PARTICIPANTS_PER_ROOM; index++) {
      room = addParticipant(room, `User ${index}`, `p${index}`, 1000 + index)
    }
    room = disconnectParticipant(room, 'p2', 5000)

    const outcome = joinRoom(room, {
      name: 'Late',
      participantId: 'late',
      newToken: 'tl',
      now: 9000,
    })
    expect(outcome.ok).toBe(true)
  })

  it('restores identity and vote when the token is known, even in a full room', () => {
    let room = buildRoom()
    for (let index = 2; index <= MAX_PARTICIPANTS_PER_ROOM; index++) {
      room = addParticipant(room, `User ${index}`, `p${index}`, 1000 + index)
    }
    room = expectOk(castVote(room, 'p2', '5'))
    room = disconnectParticipant(room, 'p2', 5000)

    const outcome = expectOk(
      joinRoom(room, {
        name: 'Other name',
        token: 't-p2',
        participantId: 'new',
        newToken: 'new',
        now: 6000,
      }),
    )
    expect(outcome.participantId).toBe('p2')
    expect(outcome.token).toBe('t-p2')
    expect(outcome.room.participants.p2).toMatchObject({
      name: 'User 2',
      connected: true,
      disconnectedAt: null,
    })
    expect(outcome.room.votes.p2).toBe('5')
  })

  it('treats an unknown token as a new participant', () => {
    const outcome = expectOk(
      joinRoom(buildRoom(), {
        name: 'Bia',
        token: 'stale',
        participantId: 'p2',
        newToken: 't2',
        now: 2000,
      }),
    )
    expect(outcome.participantId).toBe('p2')
    expect(Object.keys(outcome.room.participants)).toHaveLength(2)
  })
})

describe('disconnectParticipant', () => {
  it('marks the participant as disconnected and records when', () => {
    const room = disconnectParticipant(addParticipant(buildRoom(), 'Bia', 'p2', 2000), 'p2', 3000)
    expect(room.participants.p2).toMatchObject({ connected: false, disconnectedAt: 3000 })
    expect(room.emptySince).toBeNull()
  })

  it('sets emptySince only when the last connected participant leaves', () => {
    let room = addParticipant(buildRoom(), 'Bia', 'p2', 2000)
    room = disconnectParticipant(room, 'p1', 3000)
    expect(room.emptySince).toBeNull()
    room = disconnectParticipant(room, 'p2', 4000)
    expect(room.emptySince).toBe(4000)
  })

  it('clears emptySince when someone returns', () => {
    let room = disconnectParticipant(buildRoom(), 'p1', 3000)
    room = expectOk(
      joinRoom(room, { name: 'Ana', token: 't1', participantId: 'x', newToken: 'x', now: 4000 }),
    ).room
    expect(room.emptySince).toBeNull()
  })

  it('ignores unknown or already disconnected participants', () => {
    const room = disconnectParticipant(buildRoom(), 'p1', 3000)
    expect(disconnectParticipant(room, 'p1', 9000)).toBe(room)
    expect(disconnectParticipant(room, 'ghost', 9000)).toBe(room)
  })
})

describe('castVote', () => {
  it('records and replaces a vote while voting', () => {
    let room = expectOk(castVote(buildRoom(), 'p1', '3'))
    expect(room.votes).toEqual({ p1: '3' })
    room = expectOk(castVote(room, 'p1', '8'))
    expect(room.votes).toEqual({ p1: '8' })
  })

  it('removes the vote when the card is null', () => {
    const room = expectOk(castVote(expectOk(castVote(buildRoom(), 'p1', '3')), 'p1', null))
    expect(room.votes).toEqual({})
  })

  it('rejects a card outside the room deck', () => {
    expect(castVote(buildRoom('fibonacci'), 'p1', 'XL')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(castVote(buildRoom('tshirt'), 'p1', '5')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('rejects voting after the reveal', () => {
    const revealed = expectOk(revealRound(buildRoom(), 'p1', NO_REVEAL_HOLD))
    expect(castVote(revealed, 'p1', '3')).toEqual({ ok: false, error: 'INVALID_PHASE' })
  })

  it('rejects a vote from someone who is not in the room', () => {
    expect(castVote(buildRoom(), 'ghost', '3')).toEqual({ ok: false, error: 'FORBIDDEN' })
  })
})

function buildGroupRoomWithIds() {
  let counter = 0
  let room = addParticipant(addParticipant(buildRoom(), 'Bia', 'p2', 2000), 'Caio', 'p3', 3000)
  room = expectOk(
    setGroups(
      room,
      'p1',
      [
        { id: null, name: 'Dev' },
        { id: null, name: 'QA' },
      ],
      () => `g${++counter}`,
    ),
  )
  room = expectOk(setParticipantGroup(room, 'p1', 'p2', 'g1'))
  room = expectOk(setParticipantGroup(room, 'p1', 'p3', 'g2'))
  return room
}

describe('castVote with groups', () => {
  it('refuses every vote while no turn is open', () => {
    const room = buildGroupRoomWithIds()
    expect(castVote(room, 'p2', '3')).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('refuses a voter with no group, the facilitator included', () => {
    const room = expectOk(openGroupTurn(buildGroupRoomWithIds(), 'p1', 'g1'))
    expect(castVote(room, 'p1', '3')).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('refuses a voter outside the group in turn and accepts one inside it', () => {
    const room = expectOk(openGroupTurn(buildGroupRoomWithIds(), 'p1', 'g1'))
    expect(castVote(room, 'p3', '3')).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(expectOk(castVote(room, 'p2', '3')).votes).toEqual({ p2: '3' })
  })

  it('leaves the rooms without groups untouched', () => {
    expect(expectOk(castVote(buildRoom(), 'p1', '3')).votes).toEqual({ p1: '3' })
  })
})

describe('revealRound with groups', () => {
  it('refuses to reveal while no turn is open', () => {
    expect(revealRound(buildGroupRoomWithIds(), 'p1', NO_REVEAL_HOLD)).toEqual({
      ok: false,
      error: 'INVALID_PHASE',
    })
  })

  it('stores the result of the group in turn and keeps the others', () => {
    let room = expectOk(openGroupTurn(buildGroupRoomWithIds(), 'p1', 'g1'))
    room = expectOk(castVote(room, 'p2', '5'))
    room = expectOk(revealRound(room, 'p1', { now: 5000, holdMs: 2400 }))
    expect(room).toMatchObject({ phase: 'revealed', revealsAt: 7400 })
    expect(room.groupResults).toEqual({
      g1: { results: calculateResults(room.cards, { p2: '5' }), value: '5' },
    })

    room = expectOk(openGroupTurn(room, 'p1', 'g2'))
    room = expectOk(castVote(room, 'p3', '8'))
    room = expectOk(revealRound(room, 'p1', NO_REVEAL_HOLD))
    expect(Object.keys(room.groupResults)).toEqual(['g1', 'g2'])
    expect(room.groupResults.g1?.value).toBe('5')
    expect(room.groupResults.g2?.value).toBe('8')
  })
})

describe('removeParticipant with groups', () => {
  it('drops the vote of the removed person and keeps the rest', () => {
    let room = expectOk(openGroupTurn(buildGroupRoomWithIds(), 'p1', 'g1'))
    room = expectOk(castVote(room, 'p2', '5'))
    const removed = expectOk(removeParticipant(room, 'p1', 'p2'))
    expect(removed.votes).toEqual({})
    expect(removed).toMatchObject({ activeGroupId: 'g1', groups: room.groups })
  })
})

describe('revealRound and resetRound', () => {
  it('lets only the facilitator reveal', () => {
    const room = addParticipant(buildRoom(), 'Bia', 'p2', 2000)
    expect(revealRound(room, 'p2', NO_REVEAL_HOLD)).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(expectOk(revealRound(room, 'p1', NO_REVEAL_HOLD)).phase).toBe('revealed')
  })

  it('rejects votes and a second reveal during the hold, and a reset clears it', () => {
    const held = expectOk(revealRound(buildRoom(), 'p1', { now: 5000, holdMs: 2400 }))
    expect(castVote(held, 'p1', '3')).toEqual({ ok: false, error: 'INVALID_PHASE' })
    expect(revealRound(held, 'p1', { now: 5100, holdMs: 2400 })).toEqual({
      ok: false,
      error: 'INVALID_PHASE',
    })
    expect(expectOk(resetRound(held, 'p1'))).toMatchObject({ phase: 'voting', revealsAt: null })
  })

  it('releases the held votes only once the hold has passed', () => {
    const held = expectOk(revealRound(buildRoom(), 'p1', { now: 5000, holdMs: 2400 }))
    expect(releaseRevealIfDue(held, 7399)).toBe(held)
    expect(releaseRevealIfDue(held, 7400)).toMatchObject({ phase: 'revealed', revealsAt: null })
    const open = expectOk(revealRound(buildRoom(), 'p1', NO_REVEAL_HOLD))
    expect(releaseRevealIfDue(open, 9000)).toBe(open)
  })

  it('rejects revealing twice', () => {
    const revealed = expectOk(revealRound(buildRoom(), 'p1', NO_REVEAL_HOLD))
    expect(revealRound(revealed, 'p1', NO_REVEAL_HOLD)).toEqual({
      ok: false,
      error: 'INVALID_PHASE',
    })
  })

  it('lets only the facilitator reset, clearing votes and advancing the round', () => {
    let room = addParticipant(buildRoom(), 'Bia', 'p2', 2000)
    room = expectOk(castVote(room, 'p2', '5'))
    room = expectOk(revealRound(room, 'p1', NO_REVEAL_HOLD))
    expect(resetRound(room, 'p2')).toEqual({ ok: false, error: 'FORBIDDEN' })

    const next = expectOk(resetRound(room, 'p1'))
    expect(next).toMatchObject({ phase: 'voting', round: 2, votes: {} })
  })

  it('allows discarding a round that is still open', () => {
    const room = expectOk(castVote(buildRoom(), 'p1', '5'))
    expect(expectOk(resetRound(room, 'p1'))).toMatchObject({ phase: 'voting', round: 2, votes: {} })
  })
})

describe('promoteFacilitatorIfAbsent', () => {
  function roomWithAbsentFacilitator() {
    let room = buildRoom('fibonacci', 1000)
    room = addParticipant(room, 'Bia', 'p2', 2000)
    room = addParticipant(room, 'Caio', 'p3', 3000)
    return disconnectParticipant(room, 'p1', 10_000)
  }

  it('keeps the facilitator before the limit', () => {
    const room = roomWithAbsentFacilitator()
    const justBefore = 10_000 + FACILITATOR_ABSENCE_LIMIT_MS - 1
    expect(promoteFacilitatorIfAbsent(room, justBefore).facilitatorId).toBe('p1')
  })

  it('hands over to the longest-standing connected participant at the limit', () => {
    let room = roomWithAbsentFacilitator()
    room = disconnectParticipant(room, 'p2', 11_000)
    const promoted = promoteFacilitatorIfAbsent(room, 10_000 + FACILITATOR_ABSENCE_LIMIT_MS)
    expect(promoted.facilitatorId).toBe('p3')
  })

  it('does nothing when the facilitator is connected or nobody can take over', () => {
    const connected = buildRoom()
    expect(promoteFacilitatorIfAbsent(connected, 999_999)).toBe(connected)

    const alone = disconnectParticipant(buildRoom(), 'p1', 2000)
    expect(promoteFacilitatorIfAbsent(alone, 999_999)).toBe(alone)
  })

  it('does not give the role back when the former facilitator returns', () => {
    const room = roomWithAbsentFacilitator()
    const promoted = promoteFacilitatorIfAbsent(room, 10_000 + FACILITATOR_ABSENCE_LIMIT_MS)
    const returned = expectOk(
      joinRoom(promoted, {
        name: 'Ana',
        token: 't1',
        participantId: 'x',
        newToken: 'x',
        now: 80_000,
      }),
    ).room
    expect(returned.facilitatorId).toBe('p2')
  })
})

describe('isRoomExpired', () => {
  it('expires only after the room stays empty for the full TTL', () => {
    const room = disconnectParticipant(buildRoom(), 'p1', 5000)
    expect(isRoomExpired(room, 5000 + EMPTY_ROOM_TTL_MS - 1)).toBe(false)
    expect(isRoomExpired(room, 5000 + EMPTY_ROOM_TTL_MS)).toBe(true)
  })

  it('never expires a room with someone connected', () => {
    expect(isRoomExpired(buildRoom(), Number.MAX_SAFE_INTEGER)).toBe(false)
  })
})

describe('disconnecting from a retrospective', () => {
  it('takes the half-typed draft away, since a closed tab can no longer clear it', () => {
    const base = createRetroRoom({
      roomId: 'r',
      facilitatorName: 'Ana',
      facilitatorId: 'p1',
      facilitatorToken: 't1',
      columns: [{ id: 'good', title: 'Went well', tone: 'positive' }],
      now: 1000,
    })
    const joined = addParticipant(base, 'Bia', 'p2', 1100)
    const drafted = expectOk(
      updateRetroDraft(joined, 'p2', {
        draftId: 'd1',
        column: 'good',
        text: 'half typed',
        anonymous: true,
      }),
    ) as RetroRoom

    const gone = disconnectParticipant(drafted, 'p2', 2000) as RetroRoom
    expect(gone.participants.p2?.connected).toBe(false)
    expect(gone.drafts).toEqual({})
  })
})

describe('pruneAbsentParticipants and retro drafts', () => {
  it('drops the draft of a participant who is pruned, so it does not stay on screen', () => {
    const base = createRetroRoom({
      roomId: 'r',
      facilitatorName: 'Ana',
      facilitatorId: 'p1',
      facilitatorToken: 't1',
      columns: [{ id: 'good', title: 'Went well', tone: 'positive' }],
      now: 1000,
    })
    const joined = addParticipant(base, 'Bia', 'p2', 1100)
    const drafted = expectOk(
      updateRetroDraft(joined, 'p2', {
        draftId: 'd1',
        column: 'good',
        text: 'half typed',
        anonymous: true,
      }),
    ) as RetroRoom
    const gone = disconnectParticipant(drafted, 'p2', 2000)

    const pruned = pruneAbsentParticipants(gone, 2000 + ABSENT_PARTICIPANT_TTL_MS + 1) as RetroRoom
    expect(pruned.participants.p2).toBeUndefined()
    expect(pruned.drafts).toEqual({})
  })
})

describe('pruneAbsentParticipants', () => {
  const absentFor = (ms: number) => {
    const room = addParticipant(buildRoom(), 'Bia', 'p2', 1000)
    return { room: disconnectParticipant(room, 'p2', 5000), now: 5000 + ms }
  }

  it('drops someone who stayed away past the limit without voting', () => {
    const { room, now } = absentFor(ABSENT_PARTICIPANT_TTL_MS)
    expect(pruneAbsentParticipants(room, now).participants.p2).toBeUndefined()
  })

  it('keeps someone who has been away only briefly', () => {
    const { room, now } = absentFor(ABSENT_PARTICIPANT_TTL_MS - 1)
    expect(pruneAbsentParticipants(room, now)).toBe(room)
  })

  it('keeps an absent participant who voted, so the round result stays intact', () => {
    const joined = addParticipant(buildRoom(), 'Bia', 'p2', 1000)
    const voted = expectOk(castVote(joined, 'p2', '5'))
    const gone = disconnectParticipant(voted, 'p2', 5000)
    const later = 5000 + ABSENT_PARTICIPANT_TTL_MS
    expect(pruneAbsentParticipants(gone, later).participants.p2).toBeDefined()
  })

  it('never drops the facilitator, even when absent', () => {
    const room = disconnectParticipant(buildRoom(), 'p1', 1000)
    expect(pruneAbsentParticipants(room, 1000 + ABSENT_PARTICIPANT_TTL_MS * 2)).toBe(room)
  })

  it('never drops anyone who is connected', () => {
    const room = addParticipant(buildRoom(), 'Bia', 'p2', 1000)
    expect(pruneAbsentParticipants(room, 1000 + ABSENT_PARTICIPANT_TTL_MS * 2)).toBe(room)
  })
})

describe('round timer', () => {
  it('starts for the facilitator with an end time computed from the clock', () => {
    const room = expectOk(startTimer(buildRoom(), 'p1', 90, 10_000))
    expect(room.timer).toEqual({ durationMs: 90_000, endsAt: 100_000 })
  })

  it('refuses anyone but the facilitator', () => {
    const room = addParticipant(buildRoom(), 'Bia', 'p2', 2000)
    expect(startTimer(room, 'p2', 60, 0)).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(stopTimer(expectOk(startTimer(room, 'p1', 60, 0)), 'p2')).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })

  it('only runs while voting', () => {
    const revealed = expectOk(revealRound(buildRoom(), 'p1', NO_REVEAL_HOLD))
    expect(startTimer(revealed, 'p1', 60, 0)).toEqual({ ok: false, error: 'INVALID_PHASE' })
  })

  it('accepts the limits and rejects anything outside them', () => {
    expect(startTimer(buildRoom(), 'p1', 10, 0).ok).toBe(true)
    expect(startTimer(buildRoom(), 'p1', 1800, 0).ok).toBe(true)
    expect(startTimer(buildRoom(), 'p1', 9, 0)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(startTimer(buildRoom(), 'p1', 1801, 0)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(startTimer(buildRoom(), 'p1', 30.5, 0)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('is replaced when started again', () => {
    const first = expectOk(startTimer(buildRoom(), 'p1', 60, 0))
    const second = expectOk(startTimer(first, 'p1', 120, 5000))
    expect(second.timer).toEqual({ durationMs: 120_000, endsAt: 125_000 })
  })

  it('stops on demand', () => {
    const running = expectOk(startTimer(buildRoom(), 'p1', 60, 0))
    expect(expectOk(stopTimer(running, 'p1')).timer).toBeNull()
  })

  it('ends with the round, whether it is revealed or reset', () => {
    const running = expectOk(startTimer(buildRoom(), 'p1', 60, 0))
    expect(expectOk(revealRound(running, 'p1', NO_REVEAL_HOLD)).timer).toBeNull()
    expect(expectOk(resetRound(running, 'p1')).timer).toBeNull()
  })

  it('expires only once its end time has come, and never reveals or locks voting', () => {
    const running = expectOk(startTimer(buildRoom(), 'p1', 60, 0))
    expect(expireTimerIfDue(running, 59_999)).toBe(running)

    const expired = expireTimerIfDue(running, 60_000)
    expect(expired.timer).toBeNull()
    expect(expired.phase).toBe('voting')
    expect(expectOk(castVote(expired, 'p1', '5')).votes.p1).toBe('5')
  })

  it('leaves a room without a timer untouched', () => {
    const room = buildRoom()
    expect(expireTimerIfDue(room, 1_000_000)).toBe(room)
  })
})

describe('extending the round timer', () => {
  it('adds time to the end and to the total, keeping the start', () => {
    const running = expectOk(startTimer(buildRoom(), 'p1', 60, 0))
    const extended = expectOk(extendTimer(running, 'p1', 60, 20_000))
    expect(extended.timer).toEqual({ durationMs: 120_000, endsAt: 120_000 })
  })

  it('refuses anyone but the facilitator, and a room without a timer', () => {
    const room = addParticipant(buildRoom(), 'Bia', 'p2', 2000)
    const running = expectOk(startTimer(room, 'p1', 60, 0))
    expect(extendTimer(running, 'p2', 60, 0)).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(extendTimer(room, 'p1', 60, 0)).toEqual({ ok: false, error: 'INVALID_PHASE' })
  })

  it('restarts from now when the timer already ran out but was not swept yet', () => {
    const running = expectOk(startTimer(buildRoom(), 'p1', 60, 0))
    const extended = expectOk(extendTimer(running, 'p1', 60, 90_000))
    expect(extended.timer?.endsAt).toBe(150_000)
  })

  it('keeps the whole timer under the ceiling and rejects bad amounts', () => {
    const running = expectOk(startTimer(buildRoom(), 'p1', 1790, 0))
    expect(extendTimer(running, 'p1', 10, 0).ok).toBe(true)
    expect(extendTimer(running, 'p1', 11, 0)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(extendTimer(running, 'p1', 0, 0)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(extendTimer(running, 'p1', 1.5, 0)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })
})

describe('transferFacilitator', () => {
  const withGuest = () => addParticipant(buildRoom(), 'Bia', 'p2', 2000)

  it('hands the room to a connected participant', () => {
    expect(expectOk(transferFacilitator(withGuest(), 'p1', 'p2')).facilitatorId).toBe('p2')
  })

  it('only the facilitator can hand it over', () => {
    expect(transferFacilitator(withGuest(), 'p2', 'p1')).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('refuses someone who left, someone who does not exist, and the facilitator themselves', () => {
    const gone = disconnectParticipant(withGuest(), 'p2', 5000)
    expect(transferFacilitator(gone, 'p1', 'p2')).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(transferFacilitator(withGuest(), 'p1', 'nobody')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(transferFacilitator(withGuest(), 'p1', 'p1')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('keeps votes and the phase, and the new facilitator can reveal', () => {
    const voted = expectOk(castVote(withGuest(), 'p1', '5'))
    const handed = expectOk(transferFacilitator(voted, 'p1', 'p2'))
    expect(handed.votes).toEqual({ p1: '5' })
    expect(expectOk(revealRound(handed, 'p2', NO_REVEAL_HOLD)).phase).toBe('revealed')
    expect(revealRound(handed, 'p1', NO_REVEAL_HOLD)).toEqual({ ok: false, error: 'FORBIDDEN' })
  })
})
