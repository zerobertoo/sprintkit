import { hasPhase, PHASE } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { addParticipant, buildRoom, expectOk, NO_REVEAL_HOLD } from './room-fixtures.ts'
import { castVote, revealRound, startTimer } from './room-rules.ts'
import { toRoomView } from './room-view.ts'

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
