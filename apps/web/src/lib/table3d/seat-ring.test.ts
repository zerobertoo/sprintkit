import { describe, expect, it } from 'vitest'
import { type SeatRingPoint, seatRingPositions } from './seat-ring.ts'

const MINIMUM_SEAT_DISTANCE = 0.9

function distanceBetween(first: SeatRingPoint, second: SeatRingPoint): number {
  return Math.hypot(first.x - second.x, first.z - second.z)
}

describe('seatRingPositions', () => {
  it('returns no points for zero seats', () => {
    expect(seatRingPositions(0)).toEqual([])
  })

  it('places a single seat at the bottom, facing the viewer', () => {
    const points = seatRingPositions(1)
    expect(points).toHaveLength(1)
    expect(points[0]?.x).toBeCloseTo(0)
    expect(points[0]?.z).toBeGreaterThan(0)
  })

  for (let seatCount = 3; seatCount <= 18; seatCount += 1) {
    it(`lays out ${seatCount} seats with the viewer at the bottom and no overlap`, () => {
      const points = seatRingPositions(seatCount)
      expect(points).toHaveLength(seatCount)

      const largestDepth = Math.max(...points.map((point) => point.z))
      expect(points[0]?.z).toBeCloseTo(largestDepth)

      const pairDistances = points.flatMap((first, firstIndex) =>
        points.slice(firstIndex + 1).map((second) => distanceBetween(first, second)),
      )
      expect(Math.min(...pairDistances)).toBeGreaterThanOrEqual(MINIMUM_SEAT_DISTANCE)
    })
  }

  it('goes clockwise on screen: from the viewer at the bottom to the left end first', () => {
    const points = seatRingPositions(4)
    expect(points[1]?.x).toBeLessThan(0)
    expect(points[2]?.z).toBeLessThan(0)
    expect(points[3]?.x).toBeGreaterThan(0)
  })

  it('spaces neighbours evenly along the ring, so the ends are not more crowded than the long sides', () => {
    const points = seatRingPositions(18)
    const neighbourDistances = points.map((point, index) => {
      const next = points[(index + 1) % points.length] ?? point
      return distanceBetween(point, next)
    })
    // Chords of equal arcs differ only by the curvature, which is mild on this ellipse.
    expect(Math.max(...neighbourDistances) / Math.min(...neighbourDistances)).toBeLessThan(1.05)
  })
})
