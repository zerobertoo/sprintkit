import type { PokerRoomView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { groupResultsSummaryOf } from './group-results.ts'

const DEV = { id: 'g-dev', name: 'Dev' }
const QA = { id: 'g-qa', name: 'QA' }

function kept(groupId: string, value: string | null) {
  return { groupId, value, results: {} } as PokerRoomView['groupResults'][number]
}

function room(overrides: Partial<PokerRoomView> = {}): PokerRoomView {
  return {
    groups: [DEV, QA],
    cards: ['1', '3', '5', '8'],
    groupResults: [],
    totalEnabled: true,
    groupTotal: null,
    ...overrides,
  } as PokerRoomView
}

describe('groupResultsSummaryOf', () => {
  it('is null in a room without groups', () => {
    expect(groupResultsSummaryOf(room({ groups: [] }))).toBeNull()
  })

  it('lists every group in order, with its kept value or null', () => {
    const summary = groupResultsSummaryOf(room({ groupResults: [kept(QA.id, '3')] }))
    expect(summary?.entries).toEqual([
      { group: DEV, value: null },
      { group: QA, value: '3' },
    ])
  })

  it('shows the total as pending until every group has a value', () => {
    const summary = groupResultsSummaryOf(room({ groupResults: [kept(DEV.id, '5')] }))
    expect(summary?.total).toEqual({ value: null })
  })

  it('shows the total once the server computed it', () => {
    const summary = groupResultsSummaryOf(
      room({ groupResults: [kept(DEV.id, '5'), kept(QA.id, '3')], groupTotal: 8 }),
    )
    expect(summary?.total).toEqual({ value: 8 })
  })

  it('hides the total when it is switched off', () => {
    const summary = groupResultsSummaryOf(
      room({ totalEnabled: false, groupResults: [kept(DEV.id, '5')] }),
    )
    expect(summary?.total).toBeNull()
  })

  it('hides the total on a deck with no numeric meaning', () => {
    const summary = groupResultsSummaryOf(room({ cards: ['S', 'M', 'L'] }))
    expect(summary?.total).toBeNull()
  })
})
