const VIEWER_ANGLE = Math.PI / 2
const NEIGHBOR_GAP = (46 * Math.PI) / 180
// Below this the equal shares of the oval would put the neighbours behind the camera's view.
export const CROWDED_TABLE_FROM = Math.floor((2 * Math.PI) / NEIGHBOR_GAP) + 1
// From here up to the crowded table, the colleagues share only the half across from the viewer.
const BACK_HALF_FROM = 5
const BODY_OFFSET = 0.32
// Equal for everyone, and far enough in for the viewer's card to show above the hand of cards.
const CARD_INSET = 0.55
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
  if (count < BACK_HALF_FROM) return VIEWER_ANGLE + (index * 2 * Math.PI) / count
  if (count < CROWDED_TABLE_FROM) return Math.PI + ((index - 0.5) * Math.PI) / (count - 1)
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
    return {
      angle,
      body: [x + outX * BODY_OFFSET, 0, z + outZ * BODY_OFFSET],
      card: [x - outX * CARD_INSET, 0, z - outZ * CARD_INSET],
      facing: Math.atan2(-outX, -outZ),
    }
  })
}
