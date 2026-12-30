import type { Vector } from './throw-motion.ts'

export const CONFETTI_PIECES = 70

// How fast the air takes the burst's speed away, and how fast a piece falls after that.
const AIR_DRAG = 4.5
const FALL_SPEED = { min: 0.35, range: 0.35 } as const
const BURST_SPEED = { min: 0.9, range: 1.4 } as const
const UPWARD_PUSH = 0.9
const FLUTTER_REACH = 0.035
const DRIFT = { min: 0.3, range: 0.8 } as const

/** The height something offers to a piece above the spot (x, z), or null where it is not. */
export type ConfettiSurface = (x: number, z: number) => number | null

export const roomFloor: ConfettiSurface = () => 0

export function tableTop({ rx, rz }: { rx: number; rz: number }, height: number): ConfettiSurface {
  return (x, z) => ((x / rx) ** 2 + (z / rz) ** 2 <= 1 ? height : null)
}

export function ledge(atX: number, atZ: number, radius: number, height: number): ConfettiSurface {
  return (x, z) => (Math.hypot(x - atX, z - atZ) <= radius ? height : null)
}

export function dome([atX, atY, atZ]: Vector, radius: number): ConfettiSurface {
  return (x, z) => {
    const out = Math.hypot(x - atX, z - atZ)
    return out <= radius ? atY + Math.sqrt(radius ** 2 - out ** 2) : null
  }
}

/** The highest surface crossed on the way down from `from` to `to`. */
export function landingHeight(
  from: number,
  to: number,
  x: number,
  z: number,
  surfaces: readonly ConfettiSurface[],
): number | null {
  let landed: number | null = null
  for (const surface of surfaces) {
    const height = surface(x, z)
    if (height !== null && from >= height && to <= height && height > (landed ?? -Infinity)) {
      landed = height
    }
  }
  return landed
}

// A fixed scatter per piece, so a burst looks the same on every screen.
function noise(index: number, salt: number): number {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453
  return value - Math.floor(value)
}

export interface ConfettiPiece {
  // From where the ball broke, in world units.
  offset: Vector
  // Rotation around x, y and z.
  turn: Vector
}

/** `towards` is a unit direction on the floor plane that the whole burst also drifts in. */
export function confettiPieceAt(
  index: number,
  seconds: number,
  towards: readonly [number, number] = [0, 0],
): ConfettiPiece {
  const height = 1 - (2 * (index + 0.5)) / CONFETTI_PIECES
  const ring = Math.sqrt(1 - height * height)
  const around = index * 2.39996
  const speed = BURST_SPEED.min + BURST_SPEED.range * noise(index, 1)
  const coasted = (1 - Math.exp(-AIR_DRAG * seconds)) / AIR_DRAG
  const fall = (FALL_SPEED.min + FALL_SPEED.range * noise(index, 2)) * (seconds - coasted)
  // Flutter grows as the piece slows down and starts to float.
  const sway =
    FLUTTER_REACH * Math.min(1, seconds) * Math.sin(seconds * (6 + 5 * noise(index, 3)) + index)
  const drift = (DRIFT.min + DRIFT.range * noise(index, 6)) * coasted * AIR_DRAG
  return {
    offset: [
      Math.cos(around) * ring * speed * coasted + sway + towards[0] * drift,
      (height * speed + UPWARD_PUSH) * coasted - fall,
      Math.sin(around) * ring * speed * coasted + sway * 0.6 + towards[1] * drift,
    ],
    turn: [
      index + seconds * (4 + 8 * noise(index, 4)),
      index * 2 + seconds * 3,
      seconds * (2 + 6 * noise(index, 5)),
    ],
  }
}
