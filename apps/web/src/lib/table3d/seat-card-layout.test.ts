import { describe, expect, it } from 'vitest'
import { CARD_UNITS } from './card-textures.ts'
import { seatCardDepth } from './seat-card-layout.ts'

describe('seatCardDepth', () => {
  it('keeps the proportion of the card art', () => {
    expect(seatCardDepth(CARD_UNITS.width)).toBeCloseTo(CARD_UNITS.height)
  })
})
