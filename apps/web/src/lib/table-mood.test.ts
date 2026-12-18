import { type ParticipantView, PHASE, type Phase } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  missingVoterCount,
  nobodyVotedInTurn,
  TABLE_MOOD,
  tableMoodOf,
  turnVoteCounts,
} from './table-mood.ts'

function person(id: string, { connected = true, hasVoted = false } = {}): ParticipantView {
  return {
    id,
    name: id,
    connected,
    joinedAt: 1,
    avatarSeed: id,
    hasVoted,
    signal: null,
    groupId: null,
  }
}

function room(
  participants: ParticipantView[],
  { round = 1, phase = PHASE.voting }: { round?: number; phase?: Phase } = {},
) {
  return { participants, round, phase } as Parameters<typeof tableMoodOf>[0]
}

describe('tableMoodOf', () => {
  it('is revealed once the cards are shown, even with one person', () => {
    expect(tableMoodOf(room([person('a')], { phase: PHASE.revealed }))).toBe(TABLE_MOOD.revealed)
  })

  it('is alone for one connected person', () => {
    expect(tableMoodOf(room([person('a')]))).toBe(TABLE_MOOD.alone)
  })

  it('is alone when the others are disconnected', () => {
    const view = room([
      person('a'),
      person('b', { connected: false }),
      person('c', { connected: false }),
    ])
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.alone)
  })

  it('stays alone after the only connected person voted', () => {
    expect(tableMoodOf(room([person('a', { hasVoted: true })]))).toBe(TABLE_MOOD.alone)
  })

  it('is allVoted when every connected person voted', () => {
    const view = room([person('a', { hasVoted: true }), person('b', { hasVoted: true })])
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.allVoted)
  })

  it('does not wait for a disconnected person who did not vote', () => {
    const view = room([
      person('a', { hasVoted: true }),
      person('b', { hasVoted: true }),
      person('c', { connected: false }),
    ])
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.allVoted)
  })

  it('is waiting while some connected people have not voted', () => {
    const view = room([person('a', { hasVoted: true }), person('b'), person('c')])
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.waiting)
  })

  it('is gathering in round 1 while nobody voted', () => {
    expect(tableMoodOf(room([person('a'), person('b'), person('c')]))).toBe(TABLE_MOOD.gathering)
  })

  it('is voting in round 2 after a reset, never gathering', () => {
    const view = room([person('a'), person('b'), person('c')], { round: 2 })
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.voting)
  })
})

describe('tableMoodOf with groups', () => {
  const dev = (id: string, hasVoted = false) => ({ ...person(id, { hasVoted }), groupId: 'dev' })
  const qa = (id: string) => ({ ...person(id), groupId: 'qa' })

  function groupRoom(participants: ParticipantView[], activeGroupId: string | null) {
    return {
      ...room(participants),
      groups: [
        { id: 'dev', name: 'Dev' },
        { id: 'qa', name: 'QA' },
      ],
      activeGroupId,
    } as Parameters<typeof tableMoodOf>[0]
  }

  it('waits only for the group in turn, ignoring the other group', () => {
    const view = groupRoom([dev('d1', true), dev('d2', true), dev('d3'), qa('q1'), qa('q2')], 'dev')
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.waiting)
    expect(missingVoterCount(view)).toBe(1)
  })

  it('is allVoted once the whole group in turn voted', () => {
    const view = groupRoom(
      [dev('d1', true), dev('d2', true), dev('d3', true), qa('q1'), qa('q2')],
      'dev',
    )
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.allVoted)
    expect(missingVoterCount(view)).toBe(0)
  })

  it('is allVoted for a one-member group in turn that voted', () => {
    const view = groupRoom([dev('d1'), dev('d2'), { ...qa('q1'), hasVoted: true }], 'qa')
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.allVoted)
  })

  it('is not alone for a one-member group in turn that has not voted', () => {
    const view = groupRoom([dev('d1'), dev('d2'), qa('q1')], 'qa')
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.gathering)
    expect(tableMoodOf({ ...view, round: 2 })).toBe(TABLE_MOOD.voting)
  })

  // A full room with no turn open is not alone: nobody can vote, so it is never allVoted or waiting.
  it('is neither alone, allVoted nor waiting when no turn is open', () => {
    const view = groupRoom([dev('d1'), dev('d2', true), qa('q1')], null)
    expect(missingVoterCount(view)).toBe(0)
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.gathering)
  })

  it('treats an active group id that names no group as no turn', () => {
    const view = groupRoom([dev('d1'), dev('d2'), qa('q1')], 'ghost')
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.gathering)
  })

  it('is alone when one person is connected, whatever the groups', () => {
    const view = groupRoom([dev('d1'), { ...qa('q1'), connected: false }], 'dev')
    expect(tableMoodOf(view)).toBe(TABLE_MOOD.alone)
  })

  it('behaves as without groups when the group list is empty', () => {
    const view = { ...room([person('a', { hasVoted: true }), person('b')]), groups: [] }
    expect(tableMoodOf(view as Parameters<typeof tableMoodOf>[0])).toBe(TABLE_MOOD.waiting)
  })
})

describe('turnVoteCounts', () => {
  it('counts every connected person without groups', () => {
    const view = room([
      person('a', { hasVoted: true }),
      person('b'),
      person('c', { connected: false, hasVoted: true }),
    ])
    expect(turnVoteCounts(view)).toEqual({ voted: 1, connected: 2 })
  })

  it('counts only the connected members of the group in turn', () => {
    const view = {
      ...room([
        { ...person('d1', { hasVoted: true }), groupId: 'dev' },
        { ...person('d2'), groupId: 'dev' },
        { ...person('q1'), groupId: 'qa' },
        person('o1'),
      ]),
      groups: [
        { id: 'dev', name: 'Dev' },
        { id: 'qa', name: 'QA' },
      ],
      activeGroupId: 'dev',
    }
    expect(turnVoteCounts(view)).toEqual({ voted: 1, connected: 2 })
    expect(turnVoteCounts({ ...view, activeGroupId: null })).toEqual({ voted: 0, connected: 0 })
  })

  it('does not count a vote from outside the turn, so nobody has voted in it', () => {
    const view = {
      ...room([{ ...person('q1', { hasVoted: true }), groupId: 'qa' }, person('d1')]),
      groups: [
        { id: 'dev', name: 'Dev' },
        { id: 'qa', name: 'QA' },
      ],
      activeGroupId: 'dev',
    }
    expect(turnVoteCounts(view).voted).toBe(0)
  })
})

describe('nobodyVotedInTurn', () => {
  it('counts a disconnected voter in a room without groups, like before groups existed', () => {
    expect(
      nobodyVotedInTurn(room([person('a'), person('b', { connected: false, hasVoted: true })])),
    ).toBe(false)
    expect(nobodyVotedInTurn(room([person('a'), person('b')]))).toBe(true)
  })

  it('counts only people in the group in turn, connected or not', () => {
    const groups = [
      { id: 'dev', name: 'Dev' },
      { id: 'qa', name: 'QA' },
    ]
    const outside = {
      ...room([{ ...person('q1', { hasVoted: true }), groupId: 'qa' }, person('d1')]),
      groups,
      activeGroupId: 'dev',
    }
    expect(nobodyVotedInTurn(outside)).toBe(true)
    const inside = {
      ...room([{ ...person('d1', { connected: false, hasVoted: true }), groupId: 'dev' }]),
      groups,
      activeGroupId: 'dev',
    }
    expect(nobodyVotedInTurn(inside)).toBe(false)
  })
})

describe('missingVoterCount', () => {
  it('counts connected people who have not voted', () => {
    expect(
      missingVoterCount(room([person('a', { hasVoted: true }), person('b'), person('c')])),
    ).toBe(2)
  })

  it('ignores disconnected people', () => {
    const view = room([person('a', { hasVoted: true }), person('b', { connected: false })])
    expect(missingVoterCount(view)).toBe(0)
  })
})
