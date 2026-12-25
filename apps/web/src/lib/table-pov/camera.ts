import { CROWDED_TABLE_FROM, povFramingSeats, tableSizeFor } from './seating.ts'

export const TABLE_HEIGHT = 0.75
export const EYE_HEIGHT = 1.7
const SEAT_BACK = 0.95
// wider than this, a crowded table stretches the room and shows too much above it
const FOV_RANGE = { min: 48, max: 66 } as const
// Room kept beside the outermost colleague, in world units.
const BODY_MARGIN = 0.55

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

/** Vertical field of view fitted to the people across the table; past the limit, turn the head. */
export function povFov(count: number, aspect: number): number {
  const depth = povPose(count).position[2]
  const colleagues = povFramingSeats(count).slice(1)
  // In a crowd the two side neighbours belong at the edge of the view, so they do not widen the lens.
  const framed = count >= CROWDED_TABLE_FROM ? colleagues.slice(1, -1) : colleagues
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

const KEY_STEPS: Partial<Record<string, Look>> = {
  ArrowLeft: { yaw: 0.2, pitch: 0 },
  ArrowRight: { yaw: -0.2, pitch: 0 },
  ArrowUp: { yaw: 0, pitch: 0.1 },
  ArrowDown: { yaw: 0, pitch: -0.1 },
}
const DRAG_RADIANS_PER_PIXEL = { yaw: 0.004, pitch: 0.003 } as const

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
