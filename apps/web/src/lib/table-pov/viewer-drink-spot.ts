import { povFov, TABLE_HEIGHT } from './camera.ts'
import { tableSizeFor } from './seating.ts'

// Near the viewer's own edge and right of the hand; a narrow view pulls it toward the middle.
const OFFSET = { maxRight: 0.8, fromEdge: 0.22 } as const
const HALF_WIDTH_SHARE = 0.6
// How far from the camera that edge is.
const EDGE_DISTANCE = 1.45

export function viewerDrinkSpot(count: number, aspect: number): [number, number, number] {
  const halfWidth = Math.tan((povFov(count, aspect) * Math.PI) / 360) * aspect * EDGE_DISTANCE
  return [
    Math.min(OFFSET.maxRight, halfWidth * HALF_WIDTH_SHARE),
    TABLE_HEIGHT,
    tableSizeFor(count).rz - OFFSET.fromEdge,
  ]
}
