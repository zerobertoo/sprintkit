import { describe, expect, it } from 'vitest'
import { voteWasChanged } from './vote-change.ts'

describe('voteWasChanged', () => {
  it('is true when a vote was replaced by a different card', () => {
    expect(voteWasChanged('5', '8')).toBe(true)
  })

  it('is false for the first vote, a withdrawn vote and an unchanged vote', () => {
    expect(voteWasChanged(null, '5')).toBe(false)
    expect(voteWasChanged('5', null)).toBe(false)
    expect(voteWasChanged('5', '5')).toBe(false)
  })
})
