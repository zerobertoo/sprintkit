import { describe, expect, it } from 'vitest'
import { REVEAL_FLIP_SPRING, revealStaggerSeconds } from './reveal-flip.ts'

describe('revealStaggerSeconds', () => {
  it('starts at zero and grows with the seat', () => {
    expect(revealStaggerSeconds(0, 5)).toBe(0)
    expect(revealStaggerSeconds(2, 5)).toBeGreaterThan(revealStaggerSeconds(1, 5))
  })

  it('never makes the last seat wait more than the cap', () => {
    for (const seatCount of [1, 5, 15, 30]) {
      expect(revealStaggerSeconds(seatCount - 1, seatCount)).toBeLessThanOrEqual(0.6)
    }
  })
})

describe('REVEAL_FLIP_SPRING', () => {
  it('is underdamped, so the card overshoots a little and settles', () => {
    const { stiffness, damping, mass } = REVEAL_FLIP_SPRING
    expect(damping).toBeLessThan(2 * Math.sqrt(stiffness * mass))
  })
})
