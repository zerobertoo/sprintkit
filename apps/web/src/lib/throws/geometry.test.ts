import { describe, expect, it } from 'vitest'
import { fromBoardPoint, toBoardPoint } from './geometry.ts'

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
