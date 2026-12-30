import type { RetroThrowKind } from '@sprintkit/shared'
import type { BoardRect } from './geometry.ts'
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

// How far a plane swerves off the straight line, as a share of the screen height.
const GLIDE_SWOOP = 0.07
// A short flight swerves less, or the nose would whip round.
const GLIDE_SWOOP_PER_LENGTH = 0.1
// How high a lob rises above the straight line, as a share of the screen height.
const LOB_RISE = 0.22
// The paper plane icon points up and to the right, so its nose is 45 degrees off the heading.
const PAPER_PLANE_ICON_OFFSET_DEGREES = 45
// Mirrored, the same nose points up and to the left.
const MIRRORED_PLANE_ICON_OFFSET_DEGREES = 135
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

// A plane flying left is drawn mirrored; turning it around would put it on its back.
export function isFlightMirrored(kind: RetroThrowKind, from: PixelPoint, to: PixelPoint): boolean {
  return THROW_PROFILES[kind].flight === 'glide' && to.x < from.x
}

function glideFrames(
  kind: RetroThrowKind,
  from: PixelPoint,
  to: PixelPoint,
  viewport: Viewport,
): FlightFrame[] {
  const spanX = to.x - from.x
  const spanY = to.y - from.y
  const length = Math.hypot(spanX, spanY) || 1
  // The swerve goes across the path, up first, so the plane never doubles back.
  const side = spanX < 0 ? -1 : 1
  const acrossX = (side * spanY) / length
  const acrossY = (-side * spanX) / length
  const swoop = Math.min(GLIDE_SWOOP * viewport.height, GLIDE_SWOOP_PER_LENGTH * length)
  const iconOffset = isFlightMirrored(kind, from, to)
    ? MIRRORED_PLANE_ICON_OFFSET_DEGREES
    : PAPER_PLANE_ICON_OFFSET_DEGREES

  let previousRotate = 0
  return flightProgress.map((progress) => {
    const angle = 2 * Math.PI * progress
    const lift = swoop * Math.sin(angle) * (1 - progress)
    const liftSlope = swoop * (2 * Math.PI * Math.cos(angle) * (1 - progress) - Math.sin(angle))
    const heading = headingInDegrees(spanX + acrossX * liftSlope, spanY + acrossY * liftSlope)
    previousRotate = unwrapNear(heading + iconOffset, previousRotate)
    return {
      offset: progress,
      x: from.x + spanX * progress + acrossX * lift,
      y: from.y + spanY * progress + acrossY * lift,
      rotate: previousRotate,
      scale: between(progress, [0, 0.2, 0.6, 1], [0.8, 1.15, 1, 0.85]),
      scaleY: 1,
      opacity: between(progress, [0, 0.92, 1], [1, 1, 0]),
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
 * A flight is a function of progress, so the plane has no corners: its nose follows the real path,
 * and the lob keeps one arc. The sprite plays the sampled frames once.
 */
export function buildFlightFrames(
  kind: RetroThrowKind,
  from: PixelPoint,
  to: PixelPoint,
  viewport: Viewport,
): FlightFrame[] {
  return THROW_PROFILES[kind].flight === 'glide'
    ? glideFrames(kind, from, to, viewport)
    : lobFrames(kind, from, to, viewport)
}

/** Calm mode and reduced motion: the item appears at the target, holds for a moment and fades out. */
export function buildFadeFrames(target: PixelPoint): FlightFrame[] {
  const stops = [
    { offset: 0, opacity: 0 },
    { offset: 0.2, opacity: 1 },
    { offset: 0.7, opacity: 1 },
    { offset: 1, opacity: 0 },
  ]
  return stops.map((stop) => ({
    ...stop,
    x: target.x,
    y: target.y,
    rotate: 0,
    scale: 1,
    scaleY: 1,
  }))
}

/**
 * A point on the screen edge farthest from the target, for a throw whose thrower is not on screen.
 * It never depends on who threw, which the retro's anonymous throws rely on.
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
