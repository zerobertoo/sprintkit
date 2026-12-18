import { ROUND_EASTER_EGG } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  EASTER_EGG_DELAY_MS,
  EASTER_EGG_VISIBLE_MS,
  UNANIMOUS_CARD_LANDING_MS,
} from './easter-egg-timing.ts'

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

  it('starts the scene after the reveal has settled', () => {
    expect(EASTER_EGG_DELAY_MS).toBe(900)
  })
})
