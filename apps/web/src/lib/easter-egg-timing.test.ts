import { ROUND_EASTER_EGG } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  EASTER_EGG_MIN_DELAY_MS,
  EASTER_EGG_VISIBLE_MS,
  easterEggDelayMs,
  UNANIMOUS_CARD_LANDING_MS,
} from './easter-egg-timing.ts'
import { revealStaggerSeconds } from './effects/reveal-flip.ts'

describe('easter egg timing', () => {
  it('keeps the unanimous scene short', () => {
    expect(EASTER_EGG_VISIBLE_MS[ROUND_EASTER_EGG.unanimous]).toBe(1800)
  })

  it('leaves the nobody-knows scene as long as it was', () => {
    expect(EASTER_EGG_VISIBLE_MS[ROUND_EASTER_EGG.nobodyKnows]).toBe(3400)
  })

  it('shows the landed unanimous card for at least 600 ms before the scene ends', () => {
    expect(UNANIMOUS_CARD_LANDING_MS + 600).toBeLessThanOrEqual(
      EASTER_EGG_VISIBLE_MS[ROUND_EASTER_EGG.unanimous],
    )
  })

  it('starts the scene after the last card has flipped and settled', () => {
    for (const seatCount of [2, 5, 15, 30]) {
      const lastFlipStartsMs = revealStaggerSeconds(seatCount - 1, seatCount) * 1000
      expect(easterEggDelayMs(seatCount)).toBeGreaterThanOrEqual(lastFlipStartsMs + 600)
    }
  })

  it('never starts earlier than the base delay and waits longer for bigger tables', () => {
    expect(easterEggDelayMs(1)).toBeGreaterThanOrEqual(EASTER_EGG_MIN_DELAY_MS)
    expect(easterEggDelayMs(15)).toBeGreaterThan(easterEggDelayMs(3))
  })
})
