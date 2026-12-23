import { describe, expect, it } from 'vitest'
import { findExtremeCards } from './round.ts'

const ORDER = ['1', '2', '3', '5', '8', '13', '?']

describe('findExtremeCards', () => {
  it('marks both ends when neither holds most of the votes', () => {
    expect(findExtremeCards(ORDER, { ana: '5', bia: '8' })).toEqual({ lowest: '5', highest: '8' })
  })

  it('leaves an end unmarked when most people chose it', () => {
    const votes = { ana: '5', bia: '5', caio: '5', duda: '5', eva: '8' }
    expect(findExtremeCards(ORDER, votes)).toEqual({ lowest: null, highest: '8' })
  })

  it('does not count cards without a size towards the majority', () => {
    const votes = { ana: '3', bia: '8', caio: '8', duda: '?', eva: '?' }
    expect(findExtremeCards(ORDER, votes)).toEqual({ lowest: '3', highest: null })
  })

  it('has no extremes when everyone agrees', () => {
    expect(findExtremeCards(ORDER, { ana: '5', bia: '5' })).toBeNull()
  })
})
