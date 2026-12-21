import { THROW_AIM, type ThrowAim } from '@sprintkit/shared'
import { type PixelPoint, pickSeatOrigin, pickTableLanding, type Viewport } from './flight.ts'
import type { BoardRect } from './geometry.ts'

// A table throw keeps this far from every seat, so it never reads as aimed at a person.
export const SEAT_CLEARANCE_PIXELS = 56
const LANDING_ATTEMPTS = 12

export interface LandingLookup {
  seatCenter: (participantId: string) => PixelPoint | null
  seatCenters: readonly PixelPoint[]
  tableBox: BoardRect | null
  viewport: Viewport
}

function centerOf(box: BoardRect): PixelPoint {
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

function viewportCenter(viewport: Viewport): PixelPoint {
  return { x: viewport.width / 2, y: viewport.height / 2 }
}

function isClearOfSeats(point: PixelPoint, seats: readonly PixelPoint[]): boolean {
  return seats.every(
    (seat) => Math.hypot(point.x - seat.x, point.y - seat.y) >= SEAT_CLEARANCE_PIXELS,
  )
}

function pickFeltLanding(lookup: LandingLookup, random: () => number): PixelPoint {
  const { tableBox, seatCenters, viewport } = lookup
  if (!tableBox) return viewportCenter(viewport)
  for (let attempt = 0; attempt < LANDING_ATTEMPTS; attempt += 1) {
    const candidate = pickTableLanding(tableBox, random)
    if (isClearOfSeats(candidate, seatCenters)) return candidate
  }
  return centerOf(tableBox)
}

/**
 * Where a throw starts and lands. The start is a screen edge chosen here, by the receiving client:
 * the event carries no origin, so an anonymous throw cannot point back at the thrower.
 */
export function resolveLanding(
  aim: ThrowAim,
  lookup: LandingLookup,
  random: () => number,
): { from: PixelPoint; to: PixelPoint } {
  const to =
    aim.type === THROW_AIM.seat
      ? (lookup.seatCenter(aim.participantId) ??
        (lookup.tableBox ? centerOf(lookup.tableBox) : viewportCenter(lookup.viewport)))
      : pickFeltLanding(lookup, random)
  return { from: pickSeatOrigin(to, lookup.viewport, random), to }
}
