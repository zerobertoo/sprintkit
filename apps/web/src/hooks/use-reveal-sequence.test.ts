import { PHASE } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { revealStartsCountdown } from './use-reveal-sequence.ts'

describe('revealStartsCountdown', () => {
  it('starts when a round moves from voting to revealed', () => {
    expect(
      revealStartsCountdown({ phase: PHASE.voting, round: 1 }, { phase: PHASE.revealed, round: 1 }),
    ).toBe(true)
  })

  it('does not restart for an update inside an already revealed round', () => {
    expect(
      revealStartsCountdown(
        { phase: PHASE.revealed, round: 1 },
        { phase: PHASE.revealed, round: 1 },
      ),
    ).toBe(false)
  })

  it('does not run while voting', () => {
    expect(
      revealStartsCountdown({ phase: PHASE.voting, round: 1 }, { phase: PHASE.voting, round: 2 }),
    ).toBe(false)
  })
})
