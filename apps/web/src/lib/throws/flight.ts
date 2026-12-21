import type { RetroThrowKind, RetroThrowPoint } from '@sprintkit/shared'
import { type BoardRect, planeExitPoint } from './geometry.ts'
import { THROW_PROFILES } from './profiles.ts'

export interface PixelPoint {
  x: number
  y: number
}

export interface Viewport {
  width: number
  height: number
}

/** One sampled moment of a flight. Positions are pixels from the layer's top-left corner. */
export interface FlightFrame {
  offset: number
  x: number
  y: number
  rotate: number
  scale: number
  scaleY: number
  opacity: number
}

export const FLIGHT_FRAME_COUNT = 32
// A throw never starts this close to where it lands, as a share of the screen diagonal.
export const MIN_THROW_DISTANCE_RATIO = 0.1

// How far a plane has dropped by the end, as a share of the screen height.
const GLIDE_DROP = 0.18
// How high a lob rises above the straight line, as a share of the screen height.
const LOB_RISE = 0.22
// The paper plane icon points up and to the right, so its nose is 45 degrees off the heading.
const PAPER_PLANE_ICON_OFFSET_DEGREES = 45
const TABLE_LANDING_INSET = 0.12
// Keeps a seat throw from starting in a corner, where it would cut across the whole screen.
const ORIGIN_EDGE_MARGIN = 0.15

const flightProgress = Array.from(
  { length: FLIGHT_FRAME_COUNT },
  (_, index) => index / (FLIGHT_FRAME_COUNT - 1),
)

// Linear interpolation through (time, value) stops; the stops decide where the speed changes.
function between(progress: number, times: readonly number[], values: readonly number[]): number {
  for (let index = 1; index < times.length; index += 1) {
    const end = times[index] ?? 1
    if (progress <= end) {
      const start = times[index - 1] ?? 0
      const span = end - start
      const share = span === 0 ? 1 : (progress - start) / span
      const from = values[index - 1] ?? 0
      return from + ((values[index] ?? from) - from) * share
    }
  }
  return values.at(-1) ?? 0
}

function headingInDegrees(dx: number, dy: number): number {
  return (Math.atan2(dy, dx) * 180) / Math.PI
}

// Keeps a turn the short way round, so a plane flying left never spins through a full circle.
function unwrapNear(angle: number, reference: number): number {
  let result = angle
  while (result - reference > 180) result -= 360
  while (result - reference < -180) result += 360
  return result
}

function glideFrames(from: PixelPoint, to: PixelPoint, viewport: Viewport): FlightFrame[] {
  const exit = planeExitPoint(
    { x: from.x / viewport.width, y: from.y / viewport.height },
    { x: to.x / viewport.width, y: to.y / viewport.height },
  )
  const end = { x: exit.x * viewport.width, y: exit.y * viewport.height }
  const drop = GLIDE_DROP * viewport.height
  const spanX = end.x - from.x
  const spanY = end.y - from.y

  let previousHeading = headingInDegrees(spanX, spanY)
  return flightProgress.map((progress) => {
    const heading = unwrapNear(
      headingInDegrees(spanX, spanY + 2 * drop * progress),
      previousHeading,
    )
    previousHeading = heading
    return {
      offset: progress,
      x: from.x + spanX * progress,
      y: from.y + spanY * progress + drop * progress ** 2,
      rotate: heading + PAPER_PLANE_ICON_OFFSET_DEGREES,
      scale: between(progress, [0, 0.2, 0.6, 1], [0.8, 1.1, 1, 0.9]),
      scaleY: 1,
      opacity: 1,
    }
  })
}

function lobFrames(
  kind: RetroThrowKind,
  from: PixelPoint,
  to: PixelPoint,
  viewport: Viewport,
): FlightFrame[] {
  const { spinDegrees, splatsOnArrival } = THROW_PROFILES[kind]
  const rise = LOB_RISE * viewport.height
  return flightProgress.map((progress) => ({
    offset: progress,
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress - rise * 4 * progress * (1 - progress),
    rotate: spinDegrees * (1 - (1 - progress) ** 2),
    scale: between(
      progress,
      [0, 0.3, 0.75, 1],
      splatsOnArrival ? [0.6, 1.2, 1.3, 1.9] : [0.6, 1.2, 1.3, 1.1],
    ),
    // A tomato flattens as it hits, instead of just fading out.
    scaleY: splatsOnArrival ? between(progress, [0, 0.75, 0.9, 1], [1, 1, 1, 0.55]) : 1,
    opacity: between(progress, [0, 0.8, 0.9, 1], [1, 1, 1, 0]),
  }))
}

/**
 * A flight is a function of progress, so the plane has no corners: its nose follows the real path
 * as the fall steepens, and the lob keeps one arc. The sprite plays the sampled frames once.
 */
export function buildFlightFrames(
  kind: RetroThrowKind,
  from: PixelPoint,
  to: PixelPoint,
  viewport: Viewport,
): FlightFrame[] {
  return THROW_PROFILES[kind].flight === 'glide'
    ? glideFrames(from, to, viewport)
    : lobFrames(kind, from, to, viewport)
}

/**
 * Where a seat throw comes from: a point on the screen edge farthest from the target.
 * It never depends on who threw, so an anonymous throw cannot point back at the thrower.
 */
export function pickSeatOrigin(
  target: PixelPoint,
  viewport: Viewport,
  random: () => number,
): PixelPoint {
  const distances = [
    { side: 'left', distance: target.x },
    { side: 'right', distance: viewport.width - target.x },
    { side: 'top', distance: target.y },
    { side: 'bottom', distance: viewport.height - target.y },
  ]
  const farthest = distances.reduce((best, candidate) =>
    candidate.distance > best.distance ? candidate : best,
  )
  const along = ORIGIN_EDGE_MARGIN + (1 - 2 * ORIGIN_EDGE_MARGIN) * random()
  switch (farthest.side) {
    case 'left':
      return { x: 0, y: viewport.height * along }
    case 'right':
      return { x: viewport.width, y: viewport.height * along }
    case 'top':
      return { x: viewport.width * along, y: 0 }
    default:
      return { x: viewport.width * along, y: viewport.height }
  }
}

/** A spot on the felt for a throw at the table, kept away from the table's border. */
export function pickTableLanding(box: BoardRect, random: () => number): PixelPoint {
  const span = 1 - 2 * TABLE_LANDING_INSET
  return {
    x: box.left + box.width * (TABLE_LANDING_INSET + span * random()),
    y: box.top + box.height * (TABLE_LANDING_INSET + span * random()),
  }
}

// Removed in the next task, together with the layer that still plays these flights.
export interface Flight {
  x: number[]
  y: number[]
  times: number[]
}

export interface GlideFlight extends Flight {
  rotate: number[]
}

const STEPS = 12
const progressSteps = Array.from({ length: STEPS + 1 }, (_, index) => index / STEPS)

function legacyHeadingInDegrees(
  from: RetroThrowPoint,
  to: RetroThrowPoint,
  screen: Viewport,
): number {
  const radians = Math.atan2((to.y - from.y) * screen.height, (to.x - from.x) * screen.width)
  return (radians * 180) / Math.PI
}

export function planeGlide(
  from: RetroThrowPoint,
  to: RetroThrowPoint,
  screen: Viewport,
): GlideFlight {
  const end = planeExitPoint(from, to)
  const x = progressSteps.map((progress) => from.x + (end.x - from.x) * progress)
  const y = progressSteps.map(
    (progress) => from.y + (end.y - from.y) * progress + GLIDE_DROP * progress ** 2,
  )
  const initialHeading = legacyHeadingInDegrees(
    { x: x[0] ?? 0, y: y[0] ?? 0 },
    { x: x[1] ?? 0, y: y[1] ?? 0 },
    screen,
  )
  const rotate = progressSteps.map((_, index) => {
    const segmentStart = Math.min(index, STEPS - 1)
    const heading = legacyHeadingInDegrees(
      { x: x[segmentStart] ?? 0, y: y[segmentStart] ?? 0 },
      { x: x[segmentStart + 1] ?? 0, y: y[segmentStart + 1] ?? 0 },
      screen,
    )
    return unwrapNear(heading, initialHeading) + PAPER_PLANE_ICON_OFFSET_DEGREES
  })
  return { x, y, times: progressSteps, rotate }
}

export function lobFlight(from: RetroThrowPoint, to: RetroThrowPoint): Flight {
  const x = progressSteps.map((progress) => from.x + (to.x - from.x) * progress)
  const y = progressSteps.map(
    (progress) => from.y + (to.y - from.y) * progress - LOB_RISE * 4 * progress * (1 - progress),
  )
  return { x, y, times: progressSteps }
}
