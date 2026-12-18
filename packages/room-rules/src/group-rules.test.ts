import { MAX_GROUP_NAME_LENGTH, PHASE } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  openGroupTurn,
  setGroups,
  setParticipantGroup,
  setTotalEnabled,
  startNewCard,
} from './group-rules.ts'
import { setParticipantSignal } from './interaction-rules.ts'
import { createRetroRoom } from './retro-rules.ts'
import {
  buildTable,
  expectOk,
  groupIdGenerator,
  NO_REVEAL_HOLD,
  withGroups,
} from './room-fixtures.ts'
import { castVote, revealRound, startTimer } from './room-rules.ts'

describe('room defaults', () => {
  it('starts without groups, a turn or results, and with the total on', () => {
    const room = buildTable()
    expect(room.groups).toEqual([])
    expect(room.activeGroupId).toBeNull()
    expect(room.groupResults).toEqual({})
    expect(room.totalEnabled).toBe(true)
    expect(Object.values(room.participants).every(({ groupId }) => groupId === null)).toBe(true)
  })
})

describe('setGroups', () => {
  it('creates ids for new entries and keeps the id of entries that carry one', () => {
    const first = withGroups(buildTable())
    expect(first.groups).toEqual([
      { id: 'g1', name: 'Dev' },
      { id: 'g2', name: 'QA' },
    ])
    const second = expectOk(
      setGroups(
        first,
        'p1',
        [
          { id: 'g2', name: 'Quality' },
          { id: null, name: 'Ops' },
        ],
        () => 'fresh-id',
      ),
    )
    expect(second.groups).toEqual([
      { id: 'g2', name: 'Quality' },
      { id: 'fresh-id', name: 'Ops' },
    ])
    expect(second.groups.some(({ id }) => id === 'g1')).toBe(false)
  })

  it('starts a fresh voting round when the first group is created', () => {
    let room = buildTable()
    room = { ...room, votes: { p2: '5' } }
    room = expectOk(revealRound(room, 'p1', NO_REVEAL_HOLD))
    const created = expectOk(setGroups(room, 'p1', [{ id: null, name: 'Dev' }], groupIdGenerator()))
    expect(created.phase).toBe(PHASE.voting)
    expect(created.votes).toEqual({})
    expect(created.round).toBe(room.round + 1)
  })

  it('keeps the round when groups are added to a room that already has some', () => {
    const room = { ...withGroups(buildTable()), votes: { p2: '5' } }
    const result = expectOk(
      setGroups(
        room,
        'p1',
        [
          { id: 'g1', name: 'Dev' },
          { id: 'g2', name: 'QA' },
          { id: null, name: 'Ops' },
        ],
        groupIdGenerator(),
      ),
    )
    expect(result.votes).toEqual({ p2: '5' })
    expect(result.round).toBe(room.round)
  })

  it('trims names', () => {
    const room = expectOk(
      setGroups(buildTable(), 'p1', [{ id: null, name: '  Dev ' }], groupIdGenerator()),
    )
    expect(room.groups[0]?.name).toBe('Dev')
  })

  it('refuses a non-facilitator', () => {
    expect(setGroups(buildTable(), 'p2', [{ id: null, name: 'Dev' }], groupIdGenerator())).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })

  it('refuses a duplicate name ignoring case and spaces', () => {
    const result = setGroups(
      buildTable(),
      'p1',
      [
        { id: null, name: 'Dev' },
        { id: null, name: ' dEV ' },
      ],
      groupIdGenerator(),
    )
    expect(result).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('refuses the same existing id twice', () => {
    const room = withGroups(buildTable())
    const result = setGroups(
      room,
      'p1',
      [
        { id: 'g1', name: 'Dev' },
        { id: 'g1', name: 'Ops' },
      ],
      groupIdGenerator(),
    )
    expect(result).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('refuses a ninth group', () => {
    const entries = Array.from({ length: 9 }, (_, index) => ({ id: null, name: `G${index}` }))
    expect(setGroups(buildTable(), 'p1', entries, groupIdGenerator())).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('never gives a new group the id of an existing or another new group', () => {
    const room = withGroups(buildTable())
    const ids = ['g1', 'g2', 'g3', 'g3', 'g4']
    const result = expectOk(
      setGroups(
        room,
        'p1',
        [
          { id: 'g1', name: 'Dev' },
          { id: 'g2', name: 'QA' },
          { id: null, name: 'Ops' },
          { id: null, name: 'Design' },
        ],
        () => ids.shift() ?? 'unreachable',
      ),
    )
    expect(result.groups.map(({ id }) => id)).toEqual(['g1', 'g2', 'g3', 'g4'])
  })

  it('refuses when the id generator keeps returning ids already in use', () => {
    const room = withGroups(buildTable())
    const entries = [
      { id: 'g1', name: 'Dev' },
      { id: null, name: 'Ops' },
    ]
    expect(setGroups(room, 'p1', entries, () => 'g1')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('refuses a name longer than the limit', () => {
    const name = 'x'.repeat(MAX_GROUP_NAME_LENGTH + 1)
    expect(setGroups(buildTable(), 'p1', [{ id: null, name }], groupIdGenerator())).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('refuses an empty name and an id that is not an existing group', () => {
    expect(setGroups(buildTable(), 'p1', [{ id: null, name: '   ' }], groupIdGenerator())).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(
      setGroups(buildTable(), 'p1', [{ id: 'made-up', name: 'Dev' }], groupIdGenerator()),
    ).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('on removal, frees members, drops the kept result and closes the turn if it was open', () => {
    let room = withGroups(buildTable())
    room = expectOk(setParticipantGroup(room, 'p1', 'p2', 'g1'))
    room = expectOk(openGroupTurn(room, 'p1', 'g1'))
    room = expectOk(castVote(room, 'p2', '5'))
    room = { ...room, groupResults: { g1: { results: expectedResults(), value: '5' } } }
    const roundBefore = room.round

    const result = expectOk(setGroups(room, 'p1', [{ id: 'g2', name: 'QA' }], groupIdGenerator()))

    expect(result.participants.p2?.groupId).toBeNull()
    expect(result.groupResults).toEqual({})
    expect(result.activeGroupId).toBeNull()
    expect(result.votes).toEqual({})
    expect(result.round).toBe(roundBefore + 1)
    expect(result.phase).toBe(PHASE.voting)
  })

  it('on removal of another group, leaves the open turn alone', () => {
    let room = withGroups(buildTable())
    room = expectOk(setParticipantGroup(room, 'p1', 'p2', 'g1'))
    room = expectOk(openGroupTurn(room, 'p1', 'g1'))
    room = expectOk(castVote(room, 'p2', '5'))
    const result = expectOk(setGroups(room, 'p1', [{ id: 'g1', name: 'Dev' }], groupIdGenerator()))
    expect(result.activeGroupId).toBe('g1')
    expect(result.votes).toEqual({ p2: '5' })
    expect(result.round).toBe(room.round)
  })
})

function expectedResults() {
  return {
    distribution: [{ card: '5', count: 1 }],
    average: 5,
    median: 5,
    consensus: true,
  }
}

describe('setParticipantGroup', () => {
  it('lets a person move themself', () => {
    const room = expectOk(setParticipantGroup(withGroups(buildTable()), 'p2', 'p2', 'g1'))
    expect(room.participants.p2?.groupId).toBe('g1')
  })

  it('lets the facilitator move anyone and clear a membership', () => {
    let room = expectOk(setParticipantGroup(withGroups(buildTable()), 'p1', 'p3', 'g2'))
    expect(room.participants.p3?.groupId).toBe('g2')
    room = expectOk(setParticipantGroup(room, 'p1', 'p3', null))
    expect(room.participants.p3?.groupId).toBeNull()
  })

  it('refuses a non-facilitator moving someone else', () => {
    expect(setParticipantGroup(withGroups(buildTable()), 'p2', 'p3', 'g1')).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })

  it('refuses an unknown group and an unknown person', () => {
    const room = withGroups(buildTable())
    expect(setParticipantGroup(room, 'p2', 'p2', 'nope')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(setParticipantGroup(room, 'p1', 'ghost', 'g1')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('drops the vote of someone who leaves the group in turn, and keeps others', () => {
    let room = withGroups(buildTable())
    room = expectOk(setParticipantGroup(room, 'p1', 'p2', 'g1'))
    room = expectOk(setParticipantGroup(room, 'p1', 'p3', 'g1'))
    room = expectOk(openGroupTurn(room, 'p1', 'g1'))
    room = expectOk(castVote(room, 'p2', '5'))
    room = expectOk(castVote(room, 'p3', '8'))
    room = expectOk(setParticipantGroup(room, 'p2', 'p2', 'g2'))
    expect(room.votes).toEqual({ p3: '8' })
  })

  it('keeps the votes when someone outside the group in turn moves', () => {
    let room = withGroups(buildTable())
    room = expectOk(setParticipantGroup(room, 'p1', 'p3', 'g1'))
    room = expectOk(openGroupTurn(room, 'p1', 'g1'))
    room = expectOk(castVote(room, 'p3', '8'))
    room = expectOk(setParticipantGroup(room, 'p2', 'p2', 'g2'))
    room = expectOk(setParticipantGroup(room, 'p2', 'p2', null))
    expect(room.votes).toEqual({ p3: '8' })
  })
})

describe('openGroupTurn', () => {
  it('is facilitator only and refuses an unknown group', () => {
    const room = withGroups(buildTable())
    expect(openGroupTurn(room, 'p2', 'g1')).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(openGroupTurn(room, 'p1', 'nope')).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('starts a fresh round on every change, including closing the turn', () => {
    let room = withGroups(buildTable())
    room = expectOk(startTimer(room, 'p1', 90, 10_000))
    expect(room.timer).not.toBeNull()
    room = { ...room, votes: { p2: '5' }, revealsAt: 20_000 }
    const roundBefore = room.round
    const opened = expectOk(openGroupTurn(room, 'p1', 'g1'))
    expect(opened.activeGroupId).toBe('g1')
    expect(opened.round).toBe(roundBefore + 1)
    expect(opened.votes).toEqual({})
    expect(opened.timer).toBeNull()
    expect(opened.revealsAt).toBeNull()
    const closed = expectOk(openGroupTurn(opened, 'p1', null))
    expect(closed.activeGroupId).toBeNull()
    expect(closed.round).toBe(roundBefore + 2)
  })

  it('does nothing when the group asked for already has the turn', () => {
    let room = expectOk(setParticipantGroup(withGroups(buildTable()), 'p1', 'p2', 'g1'))
    room = expectOk(openGroupTurn(room, 'p1', 'g1'))
    room = expectOk(castVote(room, 'p2', '5'))
    room = expectOk(startTimer(room, 'p1', 90, 10_000))
    expect(expectOk(openGroupTurn(room, 'p1', 'g1'))).toEqual(room)
  })

  it('does nothing when closing a turn that is not open', () => {
    const room = withGroups(buildTable())
    expect(expectOk(openGroupTurn(room, 'p1', null))).toEqual(room)
  })

  it('clears signals', () => {
    const room = withGroups(buildTable())
    const signalled = expectOk(setParticipantSignal(room, 'p2', 'hand'))
    expect(expectOk(openGroupTurn(signalled, 'p1', 'g1')).participants.p2?.signal).toBeNull()
  })

  it('keeps results of other groups and allows reopening a group with a kept result', () => {
    const stored = { results: expectedResults(), value: '5' }
    const room = { ...withGroups(buildTable()), groupResults: { g1: stored, g2: stored } }
    const opened = expectOk(openGroupTurn(room, 'p1', 'g1'))
    expect(opened.groupResults).toEqual({ g1: stored, g2: stored })
    expect(opened.activeGroupId).toBe('g1')
  })

  it('works after a reveal', () => {
    let room = expectOk(setParticipantGroup(withGroups(buildTable()), 'p1', 'p2', 'g1'))
    room = expectOk(openGroupTurn(room, 'p1', 'g1'))
    room = expectOk(castVote(room, 'p2', '5'))
    room = expectOk(revealRound(room, 'p1', NO_REVEAL_HOLD))
    expect(expectOk(openGroupTurn(room, 'p1', 'g2')).phase).toBe(PHASE.voting)
  })
})

describe('setTotalEnabled', () => {
  it('flips the flag, facilitator only', () => {
    const room = buildTable()
    expect(expectOk(setTotalEnabled(room, 'p1', false)).totalEnabled).toBe(false)
    expect(setTotalEnabled(room, 'p2', false)).toEqual({ ok: false, error: 'FORBIDDEN' })
  })
})

describe('startNewCard', () => {
  it('clears results and the turn, starts a round and keeps groups, memberships and note', () => {
    let room = withGroups(buildTable())
    room = expectOk(setParticipantGroup(room, 'p1', 'p2', 'g1'))
    room = expectOk(openGroupTurn(room, 'p1', 'g1'))
    room = {
      ...room,
      cardNote: { label: 'PROJ-1', url: 'https://example.com/1' },
      groupResults: { g1: { results: expectedResults(), value: '5' } },
    }
    const next = expectOk(startNewCard(room, 'p1'))
    expect(next.groupResults).toEqual({})
    expect(next.activeGroupId).toBeNull()
    expect(next.round).toBe(room.round + 1)
    expect(next.groups).toEqual(room.groups)
    expect(next.participants.p2?.groupId).toBe('g1')
    expect(next.cardNote).toEqual(room.cardNote)
    expect(startNewCard(room, 'p2')).toEqual({ ok: false, error: 'FORBIDDEN' })
  })
})

describe('retro rooms', () => {
  it('refuse every group rule', () => {
    const retro = createRetroRoom({
      roomId: 'retro-1',
      facilitatorName: 'Ana',
      facilitatorId: 'p1',
      facilitatorToken: 't1',
      columns: [{ id: 'good', title: 'Went well', tone: 'positive' }],
      now: 1000,
    })
    const wrongMode = { ok: false, error: 'WRONG_MODE' }
    expect(setGroups(retro, 'p1', [], groupIdGenerator())).toEqual(wrongMode)
    expect(setParticipantGroup(retro, 'p1', 'p1', null)).toEqual(wrongMode)
    expect(openGroupTurn(retro, 'p1', null)).toEqual(wrongMode)
    expect(setTotalEnabled(retro, 'p1', false)).toEqual(wrongMode)
    expect(startNewCard(retro, 'p1')).toEqual(wrongMode)
  })
})
