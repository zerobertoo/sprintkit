export interface SeatRingPoint {
  x: number
  z: number
}

export const RING_RADIUS_X = 5.2
export const RING_RADIUS_Z = 3.1
const FULL_TURN = Math.PI * 2
const BOTTOM_ANGLE = Math.PI / 2
const ARC_SAMPLES = 720

function ringPointAt(angle: number): SeatRingPoint {
  return { x: Math.cos(angle) * RING_RADIUS_X, z: Math.sin(angle) * RING_RADIUS_Z }
}

// Cumulative length along the ellipse from the bottom, sampled finely enough to interpolate between.
const ARC_LENGTHS = (() => {
  const lengths = [0]
  let previous = ringPointAt(BOTTOM_ANGLE)
  for (let sample = 1; sample <= ARC_SAMPLES; sample += 1) {
    const point = ringPointAt(BOTTOM_ANGLE + (sample / ARC_SAMPLES) * FULL_TURN)
    lengths.push(
      (lengths[sample - 1] ?? 0) + Math.hypot(point.x - previous.x, point.z - previous.z),
    )
    previous = point
  }
  return lengths
})()

function angleAtArcLength(distance: number): number {
  let low = 0
  let high = ARC_SAMPLES
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if ((ARC_LENGTHS[middle] ?? 0) <= distance) low = middle
    else high = middle
  }
  const start = ARC_LENGTHS[low] ?? 0
  const end = ARC_LENGTHS[high] ?? start
  const share = end > start ? (distance - start) / (end - start) : 0
  return BOTTOM_ANGLE + ((low + share) / ARC_SAMPLES) * FULL_TURN
}

/**
 * Places seats on an ellipse around the table, evenly spaced by distance along it (equal angles
 * would crowd the ends). Index 0 is the viewer at the bottom of the screen (largest z) and the
 * rest follow clockwise.
 */
export function seatRingPositions(count: number): SeatRingPoint[] {
  const perimeter = ARC_LENGTHS[ARC_SAMPLES] ?? 0
  return Array.from({ length: Math.max(0, count) }, (_unused, index) =>
    ringPointAt(angleAtArcLength((index / count) * perimeter)),
  )
}
