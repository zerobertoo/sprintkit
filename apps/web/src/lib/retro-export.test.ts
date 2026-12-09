import type { RetroRoomView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { buildRetroMarkdown } from './retro-export.ts'

const labels = {
  title: 'Retro',
  anonymous: 'Anonymous',
  votes: (count: number) => `${count} votes`,
  song: 'Song',
  actions: 'Action items',
  noOwner: 'no owner',
}

function viewWith(authorName: string | null): RetroRoomView {
  return {
    id: 'room',
    kind: 'retro',
    locked: false,
    facilitatorId: 'p1',
    viewerId: 'p1',
    timer: null,
    participants: [],
    stage: 'writing',
    columns: [
      { id: 'a', title: 'Went well', tone: 'positive' },
      { id: 'b', title: 'Start', tone: 'neutral' },
    ],
    cards: [
      {
        id: 'c1',
        column: 'a',
        text: 'Nice',
        authorName,
        mine: false,
        voteCount: 0,
        voted: false,
        stickers: [],
      },
    ],
    actionItems: [],
    drafts: [],
    throwsEnabled: true,
    song: null,
  }
}

describe('buildRetroMarkdown', () => {
  it('lists the action items as a checklist with their owner', () => {
    const view = viewWith('Bia')
    view.participants = [{ id: 'p1', name: 'Ana', connected: true, joinedAt: 1, avatarSeed: 'p1' }]
    view.actionItems = [
      {
        id: 'a1',
        problem: 'Slow CI',
        action: 'Cache deps',
        ownerId: 'p1',
        done: true,
        mine: false,
      },
      { id: 'a2', problem: '', action: 'Write docs', ownerId: null, done: false, mine: false },
    ]
    const markdown = buildRetroMarkdown(view, labels)
    expect(markdown).toContain('## Action items')
    expect(markdown).toContain('- [x] Slow CI → Cache deps (Ana)')
    expect(markdown).toContain('- [ ] Write docs (no owner)')
  })

  it('prints the vote count of a card and leaves it out without votes', () => {
    const view = viewWith('Bia')
    expect(buildRetroMarkdown(view, labels)).not.toContain('votes')
    const first = view.cards[0] as RetroRoomView['cards'][number]
    const voted = { ...view, cards: [{ ...first, voteCount: 3 }] }
    expect(buildRetroMarkdown(voted, labels)).toContain('- Nice (Bia) — 3 votes')
  })

  it('lists the cards of a column ordered by votes, keeping the creation order on a tie', () => {
    const view = viewWith('Bia')
    const base = view.cards[0] as RetroRoomView['cards'][number]
    const cards = [
      { ...base, id: 'c1', text: 'first', voteCount: 1 },
      { ...base, id: 'c2', text: 'second', voteCount: 3 },
      { ...base, id: 'c3', text: 'third', voteCount: 1 },
    ]
    const markdown = buildRetroMarkdown({ ...view, cards }, labels)
    expect(markdown.indexOf('second')).toBeLessThan(markdown.indexOf('first'))
    expect(markdown.indexOf('first')).toBeLessThan(markdown.indexOf('third'))
  })

  it('prints the columns in order with their own titles', () => {
    const markdown = buildRetroMarkdown(viewWith('Bia'), labels)
    expect(markdown.indexOf('## Went well')).toBeLessThan(markdown.indexOf('## Start'))
  })

  it('prints the name only while the card shows it', () => {
    expect(buildRetroMarkdown(viewWith('Bia'), labels)).toContain('- Nice (Bia)')
    const hidden = buildRetroMarkdown(viewWith(null), labels)
    expect(hidden).toContain('- Nice (Anonymous)')
    expect(hidden).not.toContain('Bia')
  })
})
