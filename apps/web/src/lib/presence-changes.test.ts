import type { BaseParticipantView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  ALL_PRESENCE_KINDS,
  ARRIVAL_PRESENCE_KINDS,
  announcementOf,
  presenceChanges,
  settleReturns,
} from './presence-changes.ts'

function person(id: string, connected = true): BaseParticipantView {
  return { id, name: id.toUpperCase(), connected, joinedAt: 1, avatarSeed: id }
}

describe('presenceChanges', () => {
  it('reports nothing on the first view, so entering a room is not announced as a crowd', () => {
    expect(presenceChanges(null, [person('a'), person('b')], 'a')).toEqual([])
  })

  it('reports someone who appears as joined', () => {
    expect(presenceChanges([person('a')], [person('a'), person('b')], 'a')).toEqual([
      { id: 'b', name: 'B', kind: 'joined' },
    ])
  })

  it('tells a person who comes back from someone who joins for the first time', () => {
    expect(
      presenceChanges([person('a'), person('b', false)], [person('a'), person('b')], 'a'),
    ).toEqual([{ id: 'b', name: 'B', kind: 'returned' }])
  })

  it('reports a connection that dropped while the seat stays as disconnected', () => {
    expect(
      presenceChanges([person('a'), person('b')], [person('a'), person('b', false)], 'a'),
    ).toEqual([{ id: 'b', name: 'B', kind: 'disconnected' }])
  })

  it('reports a connected person who left the list as removed', () => {
    expect(presenceChanges([person('a'), person('b')], [person('a')], 'a')).toEqual([
      { id: 'b', name: 'B', kind: 'removed' },
    ])
  })

  it('stays silent when someone already shown as disconnected is pruned', () => {
    expect(presenceChanges([person('a'), person('b', false)], [person('a')], 'a')).toEqual([])
  })

  it('never reports the viewer', () => {
    expect(presenceChanges([person('a', false)], [person('a')], 'a')).toEqual([])
    expect(presenceChanges([person('a')], [person('a', false)], 'a')).toEqual([])
  })

  it('ignores a newcomer who is already disconnected', () => {
    expect(presenceChanges([person('a')], [person('a'), person('b', false)], 'a')).toEqual([])
  })
})

describe('settleReturns', () => {
  const dropped = { id: 'b', name: 'B', kind: 'disconnected' } as const
  const returned = { id: 'b', name: 'B', kind: 'returned' } as const

  it('drops a return that follows a short blip', () => {
    const droppedAt = new Map<string, number>()
    settleReturns([dropped], droppedAt, 1_000, 5_000)
    expect(settleReturns([returned], droppedAt, 2_000, 5_000)).toEqual([])
  })

  it('keeps a return after a real absence', () => {
    const droppedAt = new Map<string, number>()
    settleReturns([dropped], droppedAt, 1_000, 5_000)
    expect(settleReturns([returned], droppedAt, 9_000, 5_000)).toEqual([returned])
  })

  it('keeps a return it never saw the drop of', () => {
    expect(settleReturns([returned], new Map(), 9_000, 5_000)).toEqual([returned])
  })

  it('passes every other change through and forgets the drop once the person is back', () => {
    const droppedAt = new Map<string, number>()
    const joined = { id: 'c', name: 'C', kind: 'joined' } as const
    expect(settleReturns([dropped, joined], droppedAt, 1_000, 5_000)).toEqual([dropped, joined])
    settleReturns([returned], droppedAt, 9_000, 5_000)
    expect(droppedAt.has('b')).toBe(false)
  })
})

describe('announcementOf', () => {
  const joined = { id: 'b', name: 'B', kind: 'joined' } as const
  const returned = { id: 'c', name: 'C', kind: 'returned' } as const
  const disconnected = { id: 'd', name: 'D', kind: 'disconnected' } as const
  const removed = { id: 'e', name: 'E', kind: 'removed' } as const

  it('announces only arrivals by default, so a flaky connection or a removal stays silent', () => {
    expect(announcementOf([disconnected, removed], ARRIVAL_PRESENCE_KINDS)).toBeNull()
  })

  it('returns the last of several arrivals', () => {
    expect(announcementOf([joined, disconnected, returned], ARRIVAL_PRESENCE_KINDS)).toEqual(
      returned,
    )
  })

  it('lets a screen opt into announcing every kind', () => {
    expect(announcementOf([joined, removed], ALL_PRESENCE_KINDS)).toEqual(removed)
  })

  it('returns null when nothing changed', () => {
    expect(announcementOf([], ARRIVAL_PRESENCE_KINDS)).toBeNull()
  })
})
