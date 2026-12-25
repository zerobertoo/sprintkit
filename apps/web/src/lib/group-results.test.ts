import type { PokerRoomView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { historyLineOf, missingVotersOf } from './group-results.ts'

const DEV = { id: 'g-dev', name: 'Dev' }
const QA = { id: 'g-qa', name: 'QA' }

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
