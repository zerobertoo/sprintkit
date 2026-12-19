import type { PokerRoomView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  GROUP_VALUE_STATUS,
  groupResultsSummaryOf,
  historyLineOf,
  missingVotersOf,
} from './group-results.ts'

const DEV = { id: 'g-dev', name: 'Dev' }
const QA = { id: 'g-qa', name: 'QA' }

function kept(groupId: string, proposal: string | null, final: string | null = null) {
  return {
    groupId,
    proposal,
    final,
    value: final ?? proposal,
    results: {},
  } as PokerRoomView['groupResults'][number]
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
      { group: DEV, value: null, status: GROUP_VALUE_STATUS.none },
      { group: QA, value: '3', status: GROUP_VALUE_STATUS.proposal },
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

describe('group value status', () => {
  it('tells none, proposal and final apart, and a final wins for the value', () => {
    const summary = groupResultsSummaryOf(
      room({ groupResults: [kept(DEV.id, '5', '8'), kept(QA.id, '3')] }),
    )
    expect(summary?.entries).toEqual([
      { group: DEV, value: '8', status: GROUP_VALUE_STATUS.final },
      { group: QA, value: '3', status: GROUP_VALUE_STATUS.proposal },
    ])
  })

  it('keeps a group with a result but no numeric median as a proposal without a value', () => {
    const summary = groupResultsSummaryOf(room({ groupResults: [kept(DEV.id, null)] }))
    expect(summary?.entries[0]).toEqual({
      group: DEV,
      value: null,
      status: GROUP_VALUE_STATUS.proposal,
    })
  })
})

describe('missingVotersOf', () => {
  const participant = (
    id: string,
    groupId: string | null,
    connected: boolean,
    hasVoted: boolean,
  ) => ({
    id,
    groupId,
    connected,
    hasVoted,
  })
  const turnRoom = (activeGroupId: string | null) =>
    room({
      activeGroupId,
      participants: [
        participant('a', DEV.id, true, true),
        participant('b', DEV.id, true, false),
        participant('c', DEV.id, false, false),
        participant('d', QA.id, true, false),
      ],
    } as Partial<PokerRoomView>)

  it('counts the connected members of the group in turn who have not voted', () => {
    expect(missingVotersOf(turnRoom(DEV.id), DEV.id)).toBe(1)
  })

  it('is zero for a group that is not the one in turn', () => {
    expect(missingVotersOf(turnRoom(DEV.id), QA.id)).toBe(0)
    expect(missingVotersOf(turnRoom(null), DEV.id)).toBe(0)
  })
})

describe('historyLineOf', () => {
  const entry = {
    id: 'c1',
    cardNote: { label: 'PROJ-1', url: 'https://example.com/1' },
    total: 11,
    entries: [
      { groupName: 'Dev', value: '8', confirmed: true },
      { groupName: 'QA', value: '3', confirmed: false },
    ],
  }

  it('uses the card label as the title and marks unconfirmed values in text', () => {
    expect(historyLineOf(entry, 'No card link', 'not confirmed', '—')).toEqual({
      title: 'PROJ-1',
      url: 'https://example.com/1',
      parts: ['Dev 8', 'QA 3 (not confirmed)'],
      total: '11',
    })
  })

  it('uses the link itself as the title when the card link has no name', () => {
    const line = historyLineOf(
      { ...entry, cardNote: { label: '', url: 'https://example.com/1' } },
      'No card link',
      'not confirmed',
      '—',
    )
    expect(line.title).toBe('https://example.com/1')
  })

  it('falls back to the no-note title, renders a missing value as the placeholder and has no total', () => {
    const line = historyLineOf(
      {
        ...entry,
        cardNote: null,
        total: null,
        entries: [{ groupName: 'Dev', value: null, confirmed: false }],
      },
      'No card link',
      'not confirmed',
      '—',
    )
    expect(line).toEqual({
      title: 'No card link',
      url: null,
      parts: ['Dev —'],
      total: null,
    })
  })
})
