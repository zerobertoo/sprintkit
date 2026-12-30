import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { clipNearPlane } from './clip-near-plane.ts'

const point = (x: number, z: number) => new Vector3(x, 0, z)

describe('clipNearPlane', () => {
  it('keeps a shape that is wholly ahead of the camera', () => {
    const square = [point(-1, -2), point(1, -2), point(1, -3), point(-1, -3)]
    expect(clipNearPlane(square, 0.1)).toEqual(square)
  })

  it('cuts the edges that cross the plane instead of dropping their corners', () => {
    const square = [point(-1, -1), point(1, -1), point(1, 1), point(-1, 1)]
    const clipped = clipNearPlane(square, 0.5)
    expect(clipped.map(({ x, z }) => [x, z])).toEqual([
      [-1, -1],
      [1, -1],
      [1, -0.5],
      [-1, -0.5],
    ])
  })

  it('leaves nothing of a shape behind the camera', () => {
    expect(clipNearPlane([point(0, 1), point(1, 2), point(0, 2)], 0.1)).toEqual([])
  })
})
