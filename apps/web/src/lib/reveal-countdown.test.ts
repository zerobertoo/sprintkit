import { describe, expect, it } from 'vitest'
import { remainingRevealMs, revealCountdownStep } from './reveal-countdown.ts'

describe('revealCountdownStep', () => {
  it('counts 3, 2, 1 across the hold and ends at zero', () => {
    expect(revealCountdownStep(2400)).toBe(3)
    expect(revealCountdownStep(1700)).toBe(3)
    expect(revealCountdownStep(1600)).toBe(2)
    expect(revealCountdownStep(800)).toBe(1)
    expect(revealCountdownStep(1)).toBe(1)
    expect(revealCountdownStep(0)).toBeNull()
    expect(revealCountdownStep(-50)).toBeNull()
  })

  it('never shows a step above the first one, even when the clocks disagree', () => {
    expect(revealCountdownStep(9000)).toBe(3)
  })
})

describe('remainingRevealMs', () => {
  it('counts from when the view arrived, on the local clock only', () => {
    const reveal = { endsAt: 9_000_000, serverNow: 8_997_600 }
    expect(remainingRevealMs(reveal, 100, 100)).toBe(2400)
    expect(remainingRevealMs(reveal, 100, 1300)).toBe(1200)
    expect(remainingRevealMs(reveal, 100, 5000)).toBeLessThan(0)
  })
})
