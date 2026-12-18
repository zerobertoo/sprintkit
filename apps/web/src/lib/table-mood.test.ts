import { type ParticipantView, PHASE, type Phase } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { missingVoterCount, TABLE_MOOD, tableMoodOf } from './table-mood.ts'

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
