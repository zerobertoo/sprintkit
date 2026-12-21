import { describe, expect, it } from 'vitest'
import { fromBoardPoint, planeExitPoint, toBoardPoint } from './geometry.ts'

const BOARD = { left: 100, top: 50, width: 800, height: 400 }

describe('board points', () => {
  it('normalizes a client point to the board area', () => {
    expect(toBoardPoint({ x: 500, y: 250 }, BOARD)).toEqual({ x: 0.5, y: 0.5 })
  })

  it('clamps a point outside the board to its border', () => {
    expect(toBoardPoint({ x: 0, y: 1000 }, BOARD)).toEqual({ x: 0, y: 1 })
  })

  it('round-trips through the board', () => {
    const point = { x: 0.25, y: 0.75 }
    expect(toBoardPoint(fromBoardPoint(point, BOARD), BOARD)).toEqual(point)
  })

  it('does not divide by zero for an empty board', () => {
    expect(toBoardPoint({ x: 10, y: 10 }, { left: 0, top: 0, width: 0, height: 0 })).toEqual({
      x: 0,
      y: 0,
    })
  })
})

describe('planeExitPoint', () => {
  it('leaves through the right border when flying right', () => {
    expect(planeExitPoint({ x: 0.5, y: 0.5 }, { x: 0.75, y: 0.5 })).toEqual({ x: 1, y: 0.5 })
  })

  it('leaves through the top border when flying up', () => {
    expect(planeExitPoint({ x: 0.4, y: 0.6 }, { x: 0.4, y: 0.3 })).toEqual({ x: 0.4, y: 0 })
  })

  it('always ends on a border, whatever the direction', () => {
    const origins = [
      { x: 0.1, y: 0.2 },
      { x: 0.9, y: 0.9 },
      { x: 0.5, y: 0.5 },
    ]
    const targets = [
      { x: 0.8, y: 0.3 },
      { x: 0.2, y: 0.1 },
      { x: 0.55, y: 0.95 },
      { x: 0.05, y: 0.6 },
    ]
    for (const from of origins) {
      for (const to of targets) {
        if (Math.hypot(to.x - from.x, to.y - from.y) < 0.1) continue
        const exit = planeExitPoint(from, to)
        const onBorder =
          [0, 1].some((edge) => Math.abs(exit.x - edge) < 1e-9) ||
          [0, 1].some((edge) => Math.abs(exit.y - edge) < 1e-9)
        expect(onBorder).toBe(true)
        expect(exit.x).toBeGreaterThanOrEqual(-1e-9)
        expect(exit.x).toBeLessThanOrEqual(1 + 1e-9)
        expect(exit.y).toBeGreaterThanOrEqual(-1e-9)
        expect(exit.y).toBeLessThanOrEqual(1 + 1e-9)
      }
    }
  })

  it('returns the target for a zero-length direction instead of dividing by zero', () => {
    expect(planeExitPoint({ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 })).toEqual({ x: 0.5, y: 0.5 })
  })
})
