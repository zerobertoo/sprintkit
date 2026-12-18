import { hasPhase, PHASE } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { openGroupTurn, setGroups, setParticipantGroup, setTotalEnabled } from './group-rules.ts'
import { addParticipant, buildRoom, expectOk, NO_REVEAL_HOLD } from './room-fixtures.ts'
import { castVote, revealRound, startTimer } from './room-rules.ts'
import { toRoomView } from './room-view.ts'
import type { PokerRoom } from './types.ts'

function roomWithVotes() {
  let room = addParticipant(buildRoom(), 'Bia', 'p2', 2000)
  room = expectOk(castVote(room, 'p1', '13'))
  room = expectOk(castVote(room, 'p2', '5'))
  return room
}

describe('toRoomView', () => {
  it('shows only hasVoted and the viewer own vote while voting', () => {
    const view = toRoomView(roomWithVotes(), 'p1', 5000)
    expect(view.phase).toBe('voting')
    expect(view.viewerVote).toBe('13')
    expect(view.participants.map(({ id, hasVoted }) => ({ id, hasVoted }))).toEqual([
      { id: 'p1', hasVoted: true },
      { id: 'p2', hasVoted: true },
    ])
    expect('votes' in view).toBe(false)
    expect('results' in view).toBe(false)
  })

  it('never serializes another participant vote or any token while voting', () => {
    // The deck's card list is public by design, so only the rest of the view is searched for vote values.
    const { cards: _publicCards, ...view } = toRoomView(roomWithVotes(), 'p1', 5000)
    const serialized = JSON.stringify(view)
    expect(serialized).not.toContain('"5"')
    expect(serialized).not.toContain('t-p2')
    expect(serialized).not.toContain('"t1"')
    expect(serialized).not.toContain('token')
  })

  it('reports hasVoted false and no own vote for someone who has not voted', () => {
    const room = addParticipant(buildRoom(), 'Bia', 'p2', 2000)
    const view = toRoomView(room, 'p2', 5000)
    expect(view.viewerVote).toBeNull()
    expect(view.participants.every((participant) => !participant.hasVoted)).toBe(true)
  })

  it('reveals every vote and the results after the reveal', () => {
    const revealed = expectOk(revealRound(roomWithVotes(), 'p1', NO_REVEAL_HOLD))
    const view = toRoomView(revealed, 'p2', 5000)
    if (!hasPhase(view, PHASE.revealed)) throw new Error('expected a revealed view')
    expect(view.votes).toEqual({ p1: '13', p2: '5' })
    expect(view.results.average).toBe(9)
    expect(view.results.consensus).toBe(false)
    expect(JSON.stringify(view)).not.toContain('token')
  })

  it('holds the votes back while the reveal countdown runs and releases them after it', () => {
    const room = expectOk(revealRound(roomWithVotes(), 'p1', { now: 5000, holdMs: 2400 }))

    const during = toRoomView(room, 'p2', 6000)
    expect(during.phase).toBe(PHASE.revealing)
    expect(Object.keys(during.participants[0] ?? {})).not.toContain('vote')
    expect(during.viewerVote).not.toBe('13')
    expect('votes' in during).toBe(false)
    expect('results' in during).toBe(false)
    expect(during.viewerVote).toBe('5')
    expect(during.participants.every(({ hasVoted }) => hasVoted)).toBe(true)

    const after = toRoomView(room, 'p2', 7400)
    if (!hasPhase(after, PHASE.revealed)) throw new Error('expected a revealed view')
    expect(after.votes).toEqual({ p1: '13', p2: '5' })
  })

  it('reveals at once when there is no hold', () => {
    const room = expectOk(revealRound(roomWithVotes(), 'p1', { now: 5000, holdMs: 0 }))
    expect(toRoomView(room, 'p2', 5000).phase).toBe(PHASE.revealed)
  })

  it('has no timer unless one is running', () => {
    expect(toRoomView(buildRoom(), 'p1', 5000).timer).toBeNull()
  })

  it('carries the timer with the server clock so every client can correct its own', () => {
    const room = expectOk(startTimer(buildRoom(), 'p1', 60, 5000))
    expect(toRoomView(room, 'p2', 7000).timer).toEqual({
      durationMs: 60_000,
      endsAt: 65_000,
      serverNow: 7000,
    })
  })

  it('lists participants by join order', () => {
    let room = buildRoom()
    room = addParticipant(room, 'Caio', 'p3', 3000)
    room = addParticipant(room, 'Bia', 'p2', 2000)
    expect(toRoomView(room, 'p1', 5000).participants.map(({ id }) => id)).toEqual([
      'p1',
      'p2',
      'p3',
    ])
  })
})

function buildGroupTable(deck: 'fibonacci' | 'tshirt' = 'fibonacci'): PokerRoom {
  let counter = 0
  let room = addParticipant(addParticipant(buildRoom(deck), 'Bia', 'p2', 2000), 'Caio', 'p3', 3000)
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
  return expectOk(setParticipantGroup(room, 'p1', 'p3', 'g2'))
}

function revealGroup(room: PokerRoom, groupId: string, voterId: string, card: string): PokerRoom {
  let next = expectOk(openGroupTurn(room, 'p1', groupId))
  next = expectOk(castVote(next, voterId, card))
  return expectOk(revealRound(next, 'p1', NO_REVEAL_HOLD))
}

function bothGroupsRevealed(): PokerRoom {
  return revealGroup(revealGroup(buildGroupTable(), 'g1', 'p2', '5'), 'g2', 'p3', '3')
}

describe('toRoomView with groups', () => {
  it('lists the kept results in group order, the one in turn included once revealed', () => {
    const view = toRoomView(bothGroupsRevealed(), 'p1', 5000)
    expect(view.groups).toEqual([
      { id: 'g1', name: 'Dev' },
      { id: 'g2', name: 'QA' },
    ])
    expect(view.activeGroupId).toBe('g2')
    expect(view.groupResults.map(({ groupId, value }) => ({ groupId, value }))).toEqual([
      { groupId: 'g1', value: '5' },
      { groupId: 'g2', value: '3' },
    ])
    expect(view.participants.find(({ id }) => id === 'p2')?.groupId).toBe('g1')
  })

  it('keeps the active result and every vote out of the view while the reveal is held', () => {
    let room = revealGroup(buildGroupTable(), 'g1', 'p2', '13')
    room = expectOk(openGroupTurn(room, 'p1', 'g2'))
    room = expectOk(castVote(room, 'p3', '8'))
    room = expectOk(revealRound(room, 'p1', { now: 5000, holdMs: 2400 }))
    const view = toRoomView(room, 'p1', 6000)
    expect(view.phase).toBe(PHASE.revealing)
    expect(view.groupResults.map(({ groupId }) => groupId)).toEqual(['g1'])
    expect(view.groupTotal).toBeNull()
    const { cards: _publicCards, groupResults: shown, ...rest } = view
    expect(JSON.stringify(rest)).not.toContain('"8"')
    expect(shown.some(({ groupId }) => groupId === 'g2')).toBe(false)
  })

  it('hides an old result of the turn while voting again', () => {
    const room = revealGroup(buildGroupTable(), 'g1', 'p2', '5')
    const closed = expectOk(openGroupTurn(room, 'p1', null))
    const reopened = expectOk(openGroupTurn(closed, 'p1', 'g1'))
    const view = toRoomView(reopened, 'p1', 5000)
    expect(view.phase).toBe(PHASE.voting)
    expect(view.groupResults).toEqual([])
    expect(view.groupTotal).toBeNull()
  })

  it('sums the values only when the total is on and every group has one', () => {
    expect(toRoomView(bothGroupsRevealed(), 'p1', 5000).groupTotal).toBe(8)
    const oneMissing = revealGroup(buildGroupTable(), 'g1', 'p2', '5')
    expect(toRoomView(oneMissing, 'p1', 5000).groupTotal).toBeNull()
    const off = expectOk(setTotalEnabled(bothGroupsRevealed(), 'p1', false))
    const offView = toRoomView(off, 'p1', 5000)
    expect(offView.totalEnabled).toBe(false)
    expect(offView.groupTotal).toBeNull()
  })

  it('gives no total and no value for a T-shirt deck or coffee-only votes, without throwing', () => {
    const tshirt = revealGroup(
      revealGroup(buildGroupTable('tshirt'), 'g1', 'p2', 'M'),
      'g2',
      'p3',
      'L',
    )
    const tshirtView = toRoomView(tshirt, 'p1', 5000)
    expect(tshirtView.groupTotal).toBeNull()
    expect(tshirtView.groupResults.every(({ value }) => value === null)).toBe(true)

    const coffee = revealGroup(revealGroup(buildGroupTable(), 'g1', 'p2', '☕'), 'g2', 'p3', '☕')
    const coffeeView = toRoomView(coffee, 'p1', 5000)
    expect(coffeeView.groupTotal).toBeNull()
    expect(coffeeView.groupResults.every(({ value }) => value === null)).toBe(true)
  })

  it('leaves a room with no groups as it was, with the new fields empty', () => {
    const view = toRoomView(roomWithVotes(), 'p1', 5000)
    expect(view).toMatchObject({
      groups: [],
      activeGroupId: null,
      groupResults: [],
      totalEnabled: true,
      groupTotal: null,
    })
    expect(view.participants.every(({ groupId }) => groupId === null)).toBe(true)
    const revealed = toRoomView(
      expectOk(revealRound(roomWithVotes(), 'p1', NO_REVEAL_HOLD)),
      'p1',
      5000,
    )
    expect(revealed.groupResults).toEqual([])
  })
})
