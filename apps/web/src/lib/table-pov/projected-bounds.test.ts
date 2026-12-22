import { describe, expect, it } from 'vitest'
import { projectedBounds } from './projected-bounds.ts'

const size = { width: 800, height: 600 }
const at = (x: number, y: number, behind = false) => ({ x, y, behind })

describe('projectedBounds', () => {
  it('boxes the points on screen', () => {
    expect(projectedBounds([at(100, 200), at(500, 300), at(300, 450)], size)).toEqual({
      x: 100,
      y: 200,
      width: 400,
      height: 250,
    })
  })

  it('clips the box to the stage', () => {
    expect(projectedBounds([at(-50, 200), at(900, 700)], size)).toEqual({
      x: 0,
      y: 200,
      width: 800,
      height: 400,
    })
  })

  it('ignores points behind the camera, which project mirrored', () => {
    expect(projectedBounds([at(100, 200), at(200, 300), at(700, 10, true)], size)).toEqual({
      x: 100,
      y: 200,
      width: 100,
      height: 100,
    })
  })

  it('has no box when nothing is in view', () => {
    expect(projectedBounds([at(100, 200, true)], size)).toBeNull()
    expect(projectedBounds([at(900, 200), at(950, 300)], size)).toBeNull()
  })
})
