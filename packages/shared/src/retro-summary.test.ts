import { describe, expect, it } from 'vitest'
import { buildRetroSummary, rankRetroCards } from './retro-summary.ts'
import type { RetroCardView, RetroColumnDef } from './views.ts'

const columns: RetroColumnDef[] = [
  { id: 'good', title: 'Good', tone: 'positive' },
  { id: 'bad', title: 'Bad', tone: 'negative' },
  { id: 'idea', title: 'Ideas', tone: 'neutral' },
]

function card(id: string, column: string, voteCount: number): RetroCardView {
  return {
    id,
    column,
    text: id,
    authorName: null,
    mine: false,
    voteCount,
    voted: false,
    stickers: [],
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    groupId: null,
  }
}

describe('rankRetroCards', () => {
  it('orders by votes and keeps creation order on ties', () => {
    const ranked = rankRetroCards([
      card('a', 'good', 1),
      card('b', 'good', 2),
      card('c', 'good', 2),
    ])
    expect(ranked.map(({ id }) => id)).toEqual(['b', 'c', 'a'])
  })
})

describe('buildRetroSummary', () => {
  it('uses the top 3 cards that have at least one vote as themes', () => {
    const summary = buildRetroSummary({
      columns,
      cards: [
        card('a', 'good', 4),
        card('b', 'bad', 3),
        card('c', 'idea', 2),
        card('d', 'good', 1),
        card('e', 'bad', 0),
      ],
    })
    expect(summary.themes.map(({ id }) => id)).toEqual(['a', 'b', 'c'])
    expect(summary.totalVotes).toBe(10)
    expect(summary.voteShare).toBe(90)
    expect(summary.lead?.id).toBe('a')
  })

  it('takes strength only from positive columns and friction only from negative ones', () => {
    const summary = buildRetroSummary({
      columns,
      cards: [card('idea', 'idea', 9), card('good', 'good', 2), card('bad', 'bad', 1)],
    })
    expect(summary.topStrength?.id).toBe('good')
    expect(summary.topFriction?.id).toBe('bad')
    expect(summary.themes[0]?.id).toBe('idea')
  })

  it('leaves a signal empty when its columns have no votes', () => {
    const summary = buildRetroSummary({ columns, cards: [card('good', 'good', 0)] })
    expect(summary.topStrength).toBeNull()
    expect(summary.topFriction).toBeNull()
  })

  it('has no themes, signals or lead without votes, and a share of zero', () => {
    const summary = buildRetroSummary({ columns, cards: [card('a', 'good', 0)] })
    expect(summary.themes).toEqual([])
    expect(summary.lead).toBeNull()
    expect(summary.totalVotes).toBe(0)
    expect(summary.voteShare).toBe(0)
  })

  it('has no signals with a single neutral column', () => {
    const summary = buildRetroSummary({
      columns: [{ id: 'only', title: 'Only', tone: 'neutral' }],
      cards: [card('a', 'only', 3)],
    })
    expect(summary.topStrength).toBeNull()
    expect(summary.topFriction).toBeNull()
    expect(summary.themes).toHaveLength(1)
  })
})
