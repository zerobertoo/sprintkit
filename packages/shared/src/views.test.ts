import { describe, expect, it } from 'vitest'
import { hasPhase, PHASE, type PokerRoomView } from './views.ts'

function poker(phase: PokerRoomView['phase']): PokerRoomView {
  const base = {
    kind: 'poker',
    round: 1,
    participants: [],
    viewerVote: null,
    groups: [],
    activeGroupId: null,
    groupResults: [],
    totalEnabled: true,
    groupTotal: null,
  }
  return (phase === PHASE.revealed
    ? { ...base, phase, votes: { a: '5' }, results: { consensus: true } }
    : { ...base, phase }) as unknown as PokerRoomView
}

describe('hasPhase', () => {
  it('is true for the phase asked and false for the other', () => {
    expect(hasPhase(poker(PHASE.revealed), PHASE.revealed)).toBe(true)
    expect(hasPhase(poker(PHASE.voting), PHASE.revealed)).toBe(false)
    expect(hasPhase(poker(PHASE.voting), PHASE.voting)).toBe(true)
  })

  it('narrows the view so the votes can be read without a cast', () => {
    const view = poker(PHASE.revealed)
    const votes = hasPhase(view, PHASE.revealed) ? view.votes : {}
    expect(votes).toEqual({ a: '5' })
  })
})
