const VIEWER_ANGLE = Math.PI / 2
const NEIGHBOR_GAP = (46 * Math.PI) / 180
// Below four people nobody sits beside the viewer: there would be no one left across the table.
export const SIDE_NEIGHBORS_FROM = 4
const BODY_OFFSET = 0.32
const CARD_INSET = 0.34
// The viewer's card lies further in, or the hand of cards would cover it.
const VIEWER_CARD_INSET = 0.7
export const TABLE_CARD_WIDTH = 0.2

type Vector = [number, number, number]

export interface PovSeat {
  angle: number
  body: Vector
  card: Vector
  // Rotation around y that turns a character toward the table.
  facing: number
}

export function tableSizeFor(count: number): { rx: number; rz: number } {
  const rx = Math.max(1.9, 0.9 + count * 0.2)
  return { rx, rz: Math.max(1.35, rx * 0.64) }
}

function colleagueAngle(index: number, count: number): number {
  if (count < SIDE_NEIGHBORS_FROM) {
    const spread = Math.PI / 3
    return (Math.PI * 3) / 2 + (index - 1 - (count - 2) / 2) * spread
  }
  const span = 2 * Math.PI - 2 * NEIGHBOR_GAP
  return VIEWER_ANGLE + NEIGHBOR_GAP + ((index - 1) * span) / (count - 2)
}

/** Seats on the oval, viewer first (nearest to the camera), the rest clockwise on screen. */
export function povSeats(count: number): PovSeat[] {
  const { rx, rz } = tableSizeFor(count)
  return Array.from({ length: Math.max(0, count) }, (_unused, index) => {
    const angle = index === 0 ? VIEWER_ANGLE : colleagueAngle(index, count)
    const x = Math.cos(angle) * rx
    const z = Math.sin(angle) * rz
    const normalX = Math.cos(angle) / rx
    const normalZ = Math.sin(angle) / rz
    const length = Math.hypot(normalX, normalZ)
    const outX = normalX / length
    const outZ = normalZ / length
    const inset = index === 0 ? VIEWER_CARD_INSET : CARD_INSET
    return {
      angle,
      body: [x + outX * BODY_OFFSET, 0, z + outZ * BODY_OFFSET],
      card: [x - outX * inset, 0, z - outZ * inset],
      facing: Math.atan2(-outX, -outZ),
    }
  })
}
