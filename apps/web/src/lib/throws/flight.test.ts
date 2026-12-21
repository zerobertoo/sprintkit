import { describe, expect, it } from 'vitest'
import { resolveThrowPath } from './aim.ts'
import { lobFlight, planeGlide } from './flight.ts'

const SCREEN = { width: 1280, height: 800 }

describe('planeGlide', () => {
  const glide = planeGlide({ x: 0, y: 0.3 }, { x: 1, y: 0.3 }, SCREEN)

  it('starts at the origin and runs one keyframe per time', () => {
    expect(glide.x[0]).toBeCloseTo(0)
    expect(glide.y[0]).toBeCloseTo(0.3)
    expect(glide.times[0]).toBe(0)
    expect(glide.times.at(-1)).toBe(1)
    expect(glide.x).toHaveLength(glide.times.length)
    expect(glide.y).toHaveLength(glide.times.length)
    expect(glide.rotate).toHaveLength(glide.times.length)
  })

  it('keeps falling even when thrown flat, and falls faster toward the end', () => {
    const last = glide.y.length - 1
    const middle = Math.floor(last / 2)
    expect(glide.y[last] ?? 0).toBeGreaterThan(0.3)
    const firstHalfDrop = (glide.y[middle] ?? 0) - (glide.y[0] ?? 0)
    const secondHalfDrop = (glide.y[last] ?? 0) - (glide.y[middle] ?? 0)
    expect(secondHalfDrop).toBeGreaterThan(firstHalfDrop)
  })

  it('tilts its nose down as it falls', () => {
    expect(glide.rotate.at(-1) ?? 0).toBeGreaterThan(glide.rotate[0] ?? 0)
  })

  it('never turns the long way round when it flies to the left', () => {
    const leftward = planeGlide({ x: 1, y: 0.6 }, { x: 0, y: 0.1 }, SCREEN)
    for (let index = 1; index < leftward.rotate.length; index += 1) {
      const step = Math.abs((leftward.rotate[index] ?? 0) - (leftward.rotate[index - 1] ?? 0))
      expect(step).toBeLessThan(90)
    }
  })
})

describe('lobFlight', () => {
  const lob = lobFlight({ x: 0.5, y: 1 }, { x: 0.5, y: 0.4 })

  it('starts at the origin and lands exactly on the target', () => {
    expect(lob.x[0]).toBeCloseTo(0.5)
    expect(lob.y[0]).toBeCloseTo(1)
    expect(lob.x.at(-1)).toBeCloseTo(0.5)
    expect(lob.y.at(-1)).toBeCloseTo(0.4)
  })

  it('rises above the straight line between the two points', () => {
    const middle = Math.floor(lob.y.length / 2)
    const straightMiddle = (1 + 0.4) / 2
    expect(lob.y[middle] ?? 1).toBeLessThan(straightMiddle)
  })
})

describe('a tap with the paper plane', () => {
  it('flies in diagonally, not flat across the screen', () => {
    const path = resolveThrowPath('paper-plane', { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 })
    expect(path).not.toBeNull()
    expect(path?.from.y).not.toBeCloseTo(path?.to.y ?? 0)
  })

  it('stays inside the screen even when aimed near the top', () => {
    const path = resolveThrowPath('paper-plane', { x: 0.5, y: 0.05 }, { x: 0.5, y: 0.05 })
    expect(path?.from.y ?? -1).toBeGreaterThanOrEqual(0)
    expect(path?.from.y ?? 2).toBeLessThanOrEqual(1)
  })
})
