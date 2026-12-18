import { DECK_CARDS } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { calculateResults, groupValueOf, sumGroupValues } from './results.ts'

describe('groupValueOf', () => {
  const valueFor = (cards: readonly string[], votes: string[]) =>
    groupValueOf(
      cards,
      calculateResults(cards, Object.fromEntries(votes.map((vote, index) => [`p${index}`, vote]))),
    )

  it('rounds the median up to the nearest numeric card', () => {
    expect(valueFor(DECK_CARDS.fibonacci, ['3', '5'])).toBe('5')
    expect(valueFor(DECK_CARDS.fibonacci, ['5'])).toBe('5')
    expect(valueFor(DECK_CARDS.fibonacci, ['2', '8', '3'])).toBe('3')
  })

  it('uses the largest numeric card when the median exceeds the deck', () => {
    const cards = ['1', '2', '3', '?', '☕']
    const results = { ...calculateResults(cards, { a: '3' }), median: 100 }
    expect(groupValueOf(cards, results)).toBe('3')
  })

  it('has no value without a numeric median or a numeric deck', () => {
    expect(valueFor(DECK_CARDS.tshirt, ['M', 'L'])).toBeNull()
    expect(valueFor(DECK_CARDS.fibonacci, ['☕', '☕'])).toBeNull()
  })
})

describe('sumGroupValues', () => {
  it('adds the values and gives up on a missing one or an empty list', () => {
    expect(sumGroupValues(['5', '3'])).toBe(8)
    expect(sumGroupValues(['5', null])).toBeNull()
    expect(sumGroupValues([])).toBeNull()
  })
})

describe('calculateResults', () => {
  it('counts the distribution in deck order and skips unused cards', () => {
    const results = calculateResults(DECK_CARDS.fibonacci, { a: '8', b: '3', c: '8', d: '☕' })
    expect(results.distribution).toEqual([
      { card: '3', count: 1 },
      { card: '8', count: 2 },
      { card: '☕', count: 1 },
    ])
  })

  it('averages and takes the median of numeric votes only', () => {
    const results = calculateResults(DECK_CARDS.fibonacci, {
      a: '1',
      b: '2',
      c: '8',
      d: '?',
      e: '☕',
    })
    expect(results.average).toBeCloseTo(11 / 3)
    expect(results.median).toBe(2)
  })

  it('uses the middle pair for an even count of numeric votes', () => {
    const results = calculateResults(DECK_CARDS.fibonacci, { a: '1', b: '3', c: '5', d: '13' })
    expect(results.median).toBe(4)
    expect(results.average).toBe(5.5)
  })

  it('has no average or median without numeric votes', () => {
    const results = calculateResults(DECK_CARDS.fibonacci, { a: '?', b: '☕' })
    expect(results.average).toBeNull()
    expect(results.median).toBeNull()
  })

  it('counts the half card as 0.5 in the modified Fibonacci deck', () => {
    const results = calculateResults(DECK_CARDS['modified-fibonacci'], { a: '½', b: '1', c: '3' })
    expect(results.average).toBeCloseTo(1.5)
    expect(results.median).toBe(1)
  })

  it('averages the powers of two like any numeric deck', () => {
    const results = calculateResults(DECK_CARDS['powers-of-two'], { a: '2', b: '8', c: '?' })
    expect(results.average).toBe(5)
    expect(results.median).toBe(5)
  })

  it('shows only the distribution for T-shirt', () => {
    const results = calculateResults(DECK_CARDS.tshirt, { a: 'M', b: 'L', c: 'M' })
    expect(results.average).toBeNull()
    expect(results.median).toBeNull()
    expect(results.distribution).toEqual([
      { card: 'M', count: 2 },
      { card: 'L', count: 1 },
    ])
  })

  it('reports consensus when all votes are equal', () => {
    expect(calculateResults(DECK_CARDS.fibonacci, { a: '5', b: '5' }).consensus).toBe(true)
    expect(calculateResults(DECK_CARDS.fibonacci, { a: '5' }).consensus).toBe(true)
    expect(calculateResults(DECK_CARDS.fibonacci, { a: '5', b: '8' }).consensus).toBe(false)
  })

  it('ignores coffee when judging consensus', () => {
    expect(calculateResults(DECK_CARDS.fibonacci, { a: '5', b: '5', c: '☕' }).consensus).toBe(true)
    expect(calculateResults(DECK_CARDS.tshirt, { a: 'M', b: '☕' }).consensus).toBe(true)
  })

  it('treats unsure as a vote that breaks consensus', () => {
    expect(calculateResults(DECK_CARDS.fibonacci, { a: '5', b: '?' }).consensus).toBe(false)
  })

  it('has no consensus without decisive votes', () => {
    expect(calculateResults(DECK_CARDS.fibonacci, {}).consensus).toBe(false)
    expect(calculateResults(DECK_CARDS.fibonacci, { a: '☕', b: '☕' }).consensus).toBe(false)
  })
})
