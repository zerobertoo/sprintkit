import type { RetroCardView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { canVoteOn, votesLeft } from './retro-votes.ts'

function card(id: string, voted: boolean): RetroCardView {
  return {
    id,
    column: 'a',
    text: id,
    authorName: null,
    mine: false,
    voteCount: voted ? 1 : 0,
    voted,
    stickers: [],
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    groupId: null,
  }
}

describe('votesLeft', () => {
  it('counts only the cards the viewer voted on', () => {
    expect(votesLeft([card('a', true), card('b', false)])).toBe(2)
  })

  it('starts at the limit and never goes below zero', () => {
    expect(votesLeft([])).toBe(3)
    expect(votesLeft([card('a', true), card('b', true), card('c', true)])).toBe(0)
    expect(votesLeft([card('a', true), card('b', true), card('c', true), card('d', true)])).toBe(0)
  })
})

describe('canVoteOn', () => {
  it('blocks a new vote without free slots but always allows taking one back', () => {
    expect(canVoteOn(card('a', false), 0)).toBe(false)
    expect(canVoteOn(card('a', true), 0)).toBe(true)
    expect(canVoteOn(card('a', false), 1)).toBe(true)
  })
})
