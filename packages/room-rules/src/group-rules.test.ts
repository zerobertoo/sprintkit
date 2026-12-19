import { COFFEE_CARD, MAX_GROUP_NAME_LENGTH, MAX_HISTORY_ENTRIES, PHASE } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  openGroupTurn,
  setGroupFinal,
  setGroups,
  setParticipantGroup,
  setTotalEnabled,
  startNewCard,
} from './group-rules.ts'
import { setParticipantSignal } from './interaction-rules.ts'
import { effectiveGroupValue } from './results.ts'
import { createRetroRoom } from './retro-rules.ts'
import {
  buildGroupRoomWithIds,
  buildTable,
  expectOk,
  groupIdGenerator,
  NO_REVEAL_HOLD,
  withGroups,
} from './room-fixtures.ts'
import { castVote, resetRound, revealRound, startTimer } from './room-rules.ts'
import type { StoredGroupResult } from './types.ts'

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
    room = {
      ...room,
      groupResults: { g1: { results: expectedResults(), value: '5', final: null } },
    }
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
    const stored = { results: expectedResults(), value: '5', final: null }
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
  it('clears results, the turn and the note, starts a round and keeps groups and memberships', () => {
    let room = withGroups(buildTable())
    room = expectOk(setParticipantGroup(room, 'p1', 'p2', 'g1'))
    room = expectOk(openGroupTurn(room, 'p1', 'g1'))
    room = {
      ...room,
      cardNote: { label: 'PROJ-1', url: 'https://example.com/1' },
      groupResults: { g1: { results: expectedResults(), value: '5', final: null } },
    }
    const next = expectOk(startNewCard(room, 'p1', () => 'card-1'))
    expect(next.groupResults).toEqual({})
    expect(next.activeGroupId).toBeNull()
    expect(next.round).toBe(room.round + 1)
    expect(next.groups).toEqual(room.groups)
    expect(next.participants.p2?.groupId).toBe('g1')
    expect(next.cardNote).toBeNull()
    expect(startNewCard(room, 'p2', () => 'card-1')).toEqual({ ok: false, error: 'FORBIDDEN' })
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
    expect(startNewCard(retro, 'p1', () => 'card-1')).toEqual(wrongMode)
  })
})

function revealedGroupTurn(votes: Record<string, string> = { p2: '5' }) {
  let room = expectOk(openGroupTurn(buildGroupRoomWithIds(), 'p1', 'g1'))
  for (const [id, card] of Object.entries(votes)) room = expectOk(castVote(room, id, card))
  return expectOk(revealRound(room, 'p1', NO_REVEAL_HOLD))
}

describe('setGroupFinal', () => {
  it('stores the card as the final of a group that has a kept result', () => {
    const next = expectOk(setGroupFinal(revealedGroupTurn(), 'p1', 'g1', '8'))
    expect(next.groupResults.g1?.final).toBe('8')
    expect(next.groupResults.g1?.value).toBe('5')
  })

  it('is refused for anyone but the facilitator', () => {
    expect(setGroupFinal(revealedGroupTurn(), 'p2', 'g1', '8')).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })

  it('is refused for a group with no kept result', () => {
    expect(setGroupFinal(revealedGroupTurn(), 'p1', 'g2', '8')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('is refused for a card the deck does not have and for the coffee card', () => {
    const room = revealedGroupTurn()
    expect(setGroupFinal(room, 'p1', 'g1', '999')).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(setGroupFinal(room, 'p1', 'g1', COFFEE_CARD)).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('is refused while the group in turn is not revealed', () => {
    const revealed = revealedGroupTurn()
    const voting = expectOk(resetRound(revealed, 'p1'))
    expect(setGroupFinal(voting, 'p1', 'g1', '8')).toEqual({ ok: false, error: 'INVALID_PHASE' })
  })

  it('can change an existing final', () => {
    const first = expectOk(setGroupFinal(revealedGroupTurn(), 'p1', 'g1', '8'))
    expect(expectOk(setGroupFinal(first, 'p1', 'g1', '13')).groupResults.g1?.final).toBe('13')
  })

  it('is refused in a retro room', () => {
    const retro = createRetroRoom({
      roomId: 'retro-2',
      facilitatorName: 'Ana',
      facilitatorId: 'p1',
      facilitatorToken: 't',
      columns: [{ id: 'good', title: 'Went well', tone: 'positive' }],
      now: 1,
    })
    expect(setGroupFinal(retro, 'p1', 'g1', '8')).toEqual({ ok: false, error: 'WRONG_MODE' })
  })
})

describe('revealRound after a final', () => {
  it('clears the final of the group when it is revealed again', () => {
    let room = expectOk(setGroupFinal(revealedGroupTurn(), 'p1', 'g1', '8'))
    room = expectOk(resetRound(room, 'p1'))
    room = expectOk(castVote(room, 'p2', '3'))
    room = expectOk(revealRound(room, 'p1', NO_REVEAL_HOLD))
    expect(room.groupResults.g1).toMatchObject({ value: '3', final: null })
  })
})

describe('startNewCard history', () => {
  const note = { label: 'PROJ-1', url: 'https://example.com/1' }

  function closedRoom() {
    let room = { ...revealedGroupTurn(), cardNote: note }
    room = expectOk(setGroupFinal(room, 'p1', 'g1', '8'))
    room = expectOk(openGroupTurn(room, 'p1', 'g2'))
    room = expectOk(castVote(room, 'p3', '3'))
    return expectOk(revealRound(room, 'p1', NO_REVEAL_HOLD))
  }

  it('writes a snapshot with the final or the unconfirmed proposal and the card note', () => {
    const next = expectOk(startNewCard(closedRoom(), 'p1', () => 'card-1'))
    expect(next.history).toEqual([
      {
        id: 'card-1',
        cardNote: note,
        entries: [
          { groupName: 'Dev', value: '8', confirmed: true },
          { groupName: 'QA', value: '3', confirmed: false },
        ],
        total: 11,
      },
    ])
    expect(next.cardNote).toBeNull()
  })

  it('writes nothing when no group has a result', () => {
    const next = expectOk(startNewCard(buildGroupRoomWithIds(), 'p1', () => 'card-1'))
    expect(next.history).toEqual([])
  })

  it('lists a group without a result as an empty value', () => {
    const room = expectOk(setGroupFinal(revealedGroupTurn(), 'p1', 'g1', '8'))
    const next = expectOk(startNewCard(room, 'p1', () => 'card-1'))
    expect(next.history[0]?.entries).toEqual([
      { groupName: 'Dev', value: '8', confirmed: true },
      { groupName: 'QA', value: null, confirmed: false },
    ])
    expect(next.history[0]?.total).toBeNull()
  })

  it('keeps the group names even after the groups are renamed or removed', () => {
    const closed = expectOk(startNewCard(closedRoom(), 'p1', () => 'card-1'))
    const renamed = expectOk(setGroups(closed, 'p1', [{ id: 'g1', name: 'Backend' }], () => 'x'))
    expect(renamed.history[0]?.entries.map(({ groupName }) => groupName)).toEqual(['Dev', 'QA'])
  })

  it('has a null total when the total is off', () => {
    const off = expectOk(setTotalEnabled(closedRoom(), 'p1', false))
    expect(expectOk(startNewCard(off, 'p1', () => 'card-1')).history[0]?.total).toBeNull()
  })

  it('keeps at most MAX_HISTORY_ENTRIES, dropping the oldest', () => {
    let room = closedRoom()
    for (let index = 0; index < MAX_HISTORY_ENTRIES + 1; index++) {
      room = expectOk(startNewCard(room, 'p1', () => `card-${index}`))
      room = {
        ...room,
        groupResults: { g1: { results: expectedResults(), value: '5', final: null } },
      }
    }
    const next = expectOk(startNewCard(room, 'p1', () => 'last'))
    expect(next.history).toHaveLength(MAX_HISTORY_ENTRIES)
    expect(next.history.at(-1)?.id).toBe('last')
    expect(next.history.some(({ id }) => id === 'card-0')).toBe(false)
  })

  it('does not record the hidden result of a group that is being voted again', () => {
    const confirmed = expectOk(setGroupFinal(revealedGroupTurn(), 'p1', 'g1', '8'))
    const votingAgain = expectOk(resetRound(confirmed, 'p1'))
    expect(expectOk(startNewCard(votingAgain, 'p1', () => 'card-1')).history).toEqual([])

    const withQa = expectOk(openGroupTurn(confirmed, 'p1', 'g2'))
    const revealedQa = expectOk(
      revealRound(expectOk(castVote(withQa, 'p3', '3')), 'p1', NO_REVEAL_HOLD),
    )
    const dev = expectOk(openGroupTurn(revealedQa, 'p1', 'g1'))
    expect(expectOk(startNewCard(dev, 'p1', () => 'card-2')).history[0]?.entries).toEqual([
      { groupName: 'Dev', value: null, confirmed: false },
      { groupName: 'QA', value: '3', confirmed: false },
    ])
  })

  it('writes nothing in a room without groups', () => {
    const room = buildTable()
    expect(expectOk(startNewCard(room, 'p1', () => 'card-1')).history).toEqual([])
  })
})

describe('group total with a final', () => {
  it('sums the final instead of the proposal', () => {
    const room = expectOk(setGroupFinal(revealedGroupTurn(), 'p1', 'g1', '8'))
    expect(effectiveGroupValue(room.groupResults.g1 as StoredGroupResult)).toBe('8')
  })
})
