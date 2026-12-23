import { describe, expect, it } from 'vitest'
import { clockFlipPose } from './clock-flip.ts'

describe('clockFlipPose', () => {
  it('starts and ends flat against the wall', () => {
    expect(clockFlipPose(0, 0.36)).toEqual({ angle: 0, lift: 0, swapped: false })
    const end = clockFlipPose(1, 0.36)
    expect(end.angle).toBeCloseTo(0)
    expect(end.lift).toBeCloseTo(0)
    expect(end.swapped).toBe(true)
  })

  it('swaps the face while edge on, lifted clear of the wall', () => {
    const middle = clockFlipPose(0.5, 0.36)
    expect(middle.swapped).toBe(true)
    expect(Math.abs(middle.angle)).toBeCloseTo(Math.PI / 2)
    expect(middle.lift).toBeCloseTo(0.36)
  })

  it('stays in range when a frame overshoots', () => {
    expect(clockFlipPose(1.4, 0.36)).toEqual(clockFlipPose(1, 0.36))
  })
})
