export interface SeatRingPoint {
  x: number
  z: number
}

const RING_RADIUS_X = 5.2
const RING_RADIUS_Z = 3.1
const FULL_TURN = Math.PI * 2
const BOTTOM_ANGLE = Math.PI / 2

/**
 * Places seats on an ellipse around the table. Index 0 is the viewer at the
 * bottom of the screen (largest z) and the rest follow clockwise.
 */
export function seatRingPositions(count: number): SeatRingPoint[] {
  return Array.from({ length: Math.max(0, count) }, (_unused, index) => {
    const angle = BOTTOM_ANGLE + (index / count) * FULL_TURN
    return { x: Math.cos(angle) * RING_RADIUS_X, z: Math.sin(angle) * RING_RADIUS_Z }
  })
}
