import type { RetroThrowPoint } from '@sprintkit/shared'
import { planeExitPoint } from './geometry.ts'

export interface Flight {
  x: number[]
  y: number[]
  times: number[]
}

export interface GlideFlight extends Flight {
  rotate: number[]
}

interface Screen {
  width: number
  height: number
}

const STEPS = 12
// How far a plane has dropped by the end, as a share of the screen height.
const GLIDE_DROP = 0.18
// How high a lob rises above the straight line, as a share of the screen height.
const LOB_RISE = 0.22
// The paper plane icon points up and to the right, so its nose is 45 degrees off the heading.
const PAPER_PLANE_ICON_OFFSET_DEGREES = 45

const progressSteps = Array.from({ length: STEPS + 1 }, (_, index) => index / STEPS)

function headingInDegrees(from: RetroThrowPoint, to: RetroThrowPoint, screen: Screen): number {
  const radians = Math.atan2((to.y - from.y) * screen.height, (to.x - from.x) * screen.width)
  return (radians * 180) / Math.PI
}

// Keeps a turn the short way round, so a plane flying left never spins through a full circle.
function unwrapNear(angle: number, reference: number): number {
  let result = angle
  while (result - reference > 180) result -= 360
  while (result - reference < -180) result += 360
  return result
}

/**
 * The plane keeps its heading but loses height faster and faster, like paper does.
 * Its nose follows the real path, so it tips down as the fall steepens.
 */
export function planeGlide(
  from: RetroThrowPoint,
  to: RetroThrowPoint,
  screen: Screen,
): GlideFlight {
  const end = planeExitPoint(from, to)
  const x = progressSteps.map((progress) => from.x + (end.x - from.x) * progress)
  const y = progressSteps.map(
    (progress) => from.y + (end.y - from.y) * progress + GLIDE_DROP * progress ** 2,
  )

  const initialHeading = headingInDegrees(
    { x: x[0] ?? 0, y: y[0] ?? 0 },
    { x: x[1] ?? 0, y: y[1] ?? 0 },
    screen,
  )
  const rotate = progressSteps.map((_, index) => {
    // The last point has no next one, so it keeps the heading of the final segment.
    const segmentStart = Math.min(index, STEPS - 1)
    const heading = headingInDegrees(
      { x: x[segmentStart] ?? 0, y: y[segmentStart] ?? 0 },
      { x: x[segmentStart + 1] ?? 0, y: y[segmentStart + 1] ?? 0 },
      screen,
    )
    return unwrapNear(heading, initialHeading) + PAPER_PLANE_ICON_OFFSET_DEGREES
  })
  return { x, y, times: progressSteps, rotate }
}

/** A thrown ball or tomato goes up in an arc and comes down on the target. */
export function lobFlight(from: RetroThrowPoint, to: RetroThrowPoint): Flight {
  const x = progressSteps.map((progress) => from.x + (to.x - from.x) * progress)
  const y = progressSteps.map(
    (progress) => from.y + (to.y - from.y) * progress - LOB_RISE * 4 * progress * (1 - progress),
  )
  return { x, y, times: progressSteps }
}
