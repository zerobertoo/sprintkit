import { describe, expect, it } from 'vitest'
import { typicalFrameMs } from './display-rate.ts'

describe('typicalFrameMs', () => {
  it('takes the middle gap, so a few hiccups do not count', () => {
    expect(typicalFrameMs([16, 17, 16, 250, 17, 16, 90])).toBe(17)
  })

  it('assumes a 60 Hz display when there is nothing to judge by', () => {
    expect(typicalFrameMs([])).toBeCloseTo(1000 / 60)
  })
})
