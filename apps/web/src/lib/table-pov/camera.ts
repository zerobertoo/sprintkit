import { povSeats, SIDE_NEIGHBORS_FROM, tableSizeFor } from './seating.ts'

export const TABLE_HEIGHT = 0.75
export const EYE_HEIGHT = 1.7
const SEAT_BACK = 0.95
const FOV_RANGE = { min: 48, max: 78 } as const
// Room kept beside the outermost colleague, in world units.
const BODY_MARGIN = 0.3

export const LOOK_LIMIT = { yaw: 1.92, pitchUp: 0.45, pitchDown: 0.55 } as const

export interface Look {
  yaw: number
  pitch: number
}

export interface PovPose {
  position: [number, number, number]
  pitch: number
}

export function povPose(count: number): PovPose {
  const { rz } = tableSizeFor(count)
  const depth = rz + SEAT_BACK
  const lookZ = -rz * 0.1
  return {
    position: [0, EYE_HEIGHT, depth],
    pitch: Math.atan2(TABLE_HEIGHT + 0.05 - EYE_HEIGHT, depth - lookZ),
  }
}

/** Vertical field of view that keeps the people across the table inside the frame. */
export function povFov(count: number, aspect: number): number {
  const depth = povPose(count).position[2]
  const colleagues = povSeats(count).slice(1)
  // The two side neighbours belong at the edge of the view, so they do not widen the lens.
  const framed = count >= SIDE_NEIGHBORS_FROM ? colleagues.slice(1, -1) : colleagues
  const halfWidth = Math.max(
    0,
    ...framed.map(({ body }) => (Math.abs(body[0]) + BODY_MARGIN) / (depth - body[2])),
  )
  const vertical = (2 * Math.atan(halfWidth / aspect) * 180) / Math.PI
  return Math.round(Math.min(FOV_RANGE.max, Math.max(FOV_RANGE.min, vertical)))
}

export function clampLook({ yaw, pitch }: Look): Look {
  return {
    yaw: Math.min(LOOK_LIMIT.yaw, Math.max(-LOOK_LIMIT.yaw, yaw)),
    pitch: Math.min(LOOK_LIMIT.pitchUp, Math.max(-LOOK_LIMIT.pitchDown, pitch)),
  }
}

/** Where the head points once the lean is added, still inside the look limits. */
export function headLook(look: Look, lean: Look): Look {
  return clampLook({ yaw: look.yaw + lean.yaw, pitch: look.pitch + lean.pitch })
}

const KEY_STEPS: Partial<Record<string, Look>> = {
  ArrowLeft: { yaw: 0.2, pitch: 0 },
  ArrowRight: { yaw: -0.2, pitch: 0 },
  ArrowUp: { yaw: 0, pitch: 0.1 },
  ArrowDown: { yaw: 0, pitch: -0.1 },
}
const DRAG_RADIANS_PER_PIXEL = { yaw: 0.004, pitch: 0.003 } as const
// Wide enough to lean toward a neighbour and see them.
const PARALLAX = { yaw: 0.42, pitch: 0.09, x: 0.28, y: 0.12 } as const

export const RECENTRE_KEY = 'Home'

/** The head after a key press, or null when the key does not move it. */
export function lookAfterKey(look: Look, key: string): Look | null {
  if (key === RECENTRE_KEY) return { yaw: 0, pitch: 0 }
  const step = KEY_STEPS[key]
  return step ? clampLook({ yaw: look.yaw + step.yaw, pitch: look.pitch + step.pitch }) : null
}

export function lookAfterDrag(look: Look, deltaX: number, deltaY: number): Look {
  return clampLook({
    yaw: look.yaw + deltaX * DRAG_RADIANS_PER_PIXEL.yaw,
    pitch: look.pitch + deltaY * DRAG_RADIANS_PER_PIXEL.pitch,
  })
}

/** How the head leans for a pointer at (x, y), each from -1 to 1 across the stage, y upward. */
export function parallaxLook(x: number, y: number) {
  return {
    yaw: -x * PARALLAX.yaw,
    pitch: y * PARALLAX.pitch,
    shiftX: x * PARALLAX.x,
    shiftY: y * PARALLAX.y,
  }
}
