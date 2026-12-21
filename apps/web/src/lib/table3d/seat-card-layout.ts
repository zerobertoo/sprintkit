import { EXTREME_SHAKE, REVEAL_BOUNCE } from './card-motion.ts'
import { CARD_UNITS } from './card-textures.ts'
import { worldToScreen } from './project.ts'
import { type SeatRingPoint, seatRingPositions } from './seat-ring.ts'
import {
  rectAround,
  TABLE3D_FELT,
  TABLE3D_SEAT_CARD_RISE,
  type Table3dBox,
  type Table3dLayout,
  table3dLayout,
  viewProjectionOf,
} from './table-layout.ts'

const CARD_DEPTH_PER_WIDTH = CARD_UNITS.height / CARD_UNITS.width
// World widths tried for the cards, largest first. The size depends on the box alone, so the cards do
// not change size as people join.
export const SEAT_CARD_WIDTH = { max: 0.7, min: 0.3, step: 0.02 } as const
// Just above the felt top (y = 0), so the card never flickers into it.
export const SEAT_CARD_REST_HEIGHT = 0.012
// The 2D extreme outline: 2px plus a 1px offset around the 39px seat card.
export const SEAT_CARD_OUTLINE_SHARE = 3 / 39
// Under this a value is no longer easy to read (the 2D seat card is 39px); a table that cannot hold the
// cards at this width stays in 2D. At this width the 38px DM Mono value stands about 14px tall.
export const SEAT_CARD_MIN_PIXEL_WIDTH = 34
const FELT_MARGIN = 0.05
const RAY_SAMPLES = 32
const SEAT_COUNTS_CHECKED = 18

interface WorldBounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

interface BoxRect {
  left: number
  top: number
  width: number
  height: number
}

type CardLayoutInput = Pick<
  Table3dLayout,
  'camera' | 'box' | 'seats' | 'seatSize' | 'center' | 'centerSize'
>

export function seatCardDepth(width: number): number {
  return width * CARD_DEPTH_PER_WIDTH
}

/** The most a card covers on the felt while resting, bouncing, shaking and outlined. */
export function seatCardFootprint(card: SeatRingPoint, width: number, reach = true): WorldBounds {
  const outline = width * SEAT_CARD_OUTLINE_SHARE
  const bounce = reach ? REVEAL_BOUNCE.peakScale : 1
  const halfWidth = (width / 2) * bounce + (reach ? EXTREME_SHAKE.amplitude * width + outline : 0)
  const halfDepth = (seatCardDepth(width) / 2) * bounce + (reach ? outline : 0)
  return {
    minX: card.x - halfWidth,
    maxX: card.x + halfWidth,
    minZ: card.z - halfDepth,
    maxZ: card.z + halfDepth,
  }
}

function insideFelt(x: number, z: number): boolean {
  const { halfWidth, halfDepth } = TABLE3D_FELT
  const endCenterX = halfWidth - halfDepth
  const limit = halfDepth - FELT_MARGIN
  if (Math.abs(x) <= endCenterX) return Math.abs(z) <= limit
  return Math.hypot(Math.abs(x) - endCenterX, z) <= limit
}

function footprintOnFelt(card: SeatRingPoint, width: number): boolean {
  const footprint = seatCardFootprint(card, width)
  return [footprint.minX, footprint.maxX].every((x) =>
    [footprint.minZ, footprint.maxZ].every((z) => insideFelt(x, z)),
  )
}

/**
 * The pixels a card can cover in the box: its resting corners and, with `reach`, the bounce, shake,
 * outline and the corners at the top of the turn (edge-on, its centre is half a width up).
 */
export function seatCardScreenRect(
  card: SeatRingPoint,
  width: number,
  layout: Pick<Table3dLayout, 'camera' | 'box'>,
  { reach = true }: { reach?: boolean } = {},
): BoxRect {
  const viewProjection = viewProjectionOf(layout.camera)
  const footprint = seatCardFootprint(card, width, reach)
  const heights = reach
    ? [SEAT_CARD_REST_HEIGHT, SEAT_CARD_REST_HEIGHT + (width / 2) * REVEAL_BOUNCE.peakScale]
    : [SEAT_CARD_REST_HEIGHT]
  const points = heights.flatMap((y) =>
    [footprint.minX, footprint.maxX].flatMap((x) =>
      [footprint.minZ, footprint.maxZ].map((z) =>
        worldToScreen({ x, y, z }, viewProjection, layout.box),
      ),
    ),
  )
  const xs = points.map((point) => point?.x ?? Number.NaN)
  const ys = points.map((point) => point?.y ?? Number.NaN)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }
}

function rectsOverlap(first: BoxRect, second: BoxRect): boolean {
  return (
    first.left < second.left + second.width &&
    second.left < first.left + first.width &&
    first.top < second.top + second.height &&
    second.top < first.top + first.height
  )
}

// What a card must keep clear of: the title on the felt and each seat. The 2D vote card is hidden in
// 3D, so the seat is its own content only, without the 12px the card rose above it.
function obstaclesOf(layout: CardLayoutInput): BoxRect[] {
  const seatSize = {
    width: layout.seatSize.width,
    height: layout.seatSize.height - TABLE3D_SEAT_CARD_RISE,
  }
  return [
    rectAround(layout.center, layout.centerSize),
    ...layout.seats.map((seat) => rectAround(seat, seatSize)),
  ]
}

// Walks in from the seat toward the centre and takes the first spot on the felt clear of everything,
// so the card lies right in front of its seat and as far from the title as it can.
function clearSpotToward(
  seat: SeatRingPoint,
  width: number,
  layout: CardLayoutInput,
  obstacles: readonly BoxRect[],
): { card: SeatRingPoint; rect: BoxRect } | null {
  for (let sample = 0; sample < RAY_SAMPLES; sample += 1) {
    const share = 1 - sample / RAY_SAMPLES
    const card = { x: seat.x * share, z: seat.z * share }
    if (!footprintOnFelt(card, width)) continue
    const rect = seatCardScreenRect(card, width, layout)
    if (obstacles.some((obstacle) => rectsOverlap(rect, obstacle))) continue
    return { card, rect }
  }
  return null
}

function placeCards(layout: CardLayoutInput, width: number): SeatRingPoint[] | null {
  const obstacles = obstaclesOf(layout)
  const placed: { card: SeatRingPoint; rect: BoxRect }[] = []
  for (const seat of seatRingPositions(layout.seats.length)) {
    const spot = clearSpotToward(seat, width, layout, obstacles)
    if (!spot || placed.some(({ rect }) => rectsOverlap(rect, spot.rect))) return null
    placed.push(spot)
  }
  return placed.map(({ card }) => card)
}

function cardWidths(): number[] {
  const widths: number[] = []
  for (
    let width = SEAT_CARD_WIDTH.max;
    width >= SEAT_CARD_WIDTH.min - 1e-9;
    width -= SEAT_CARD_WIDTH.step
  ) {
    widths.push(Number(width.toFixed(4)))
  }
  return widths
}

/** The card's width on screen: the span of its resting corners, the near edge being the widest. */
export function seatCardPixelWidth(
  card: SeatRingPoint,
  width: number,
  layout: Pick<Table3dLayout, 'camera' | 'box'>,
): number {
  return seatCardScreenRect(card, width, layout, { reach: false }).width
}
function cardsFitAtFloor(layout: CardLayoutInput, width: number): boolean {
  const cards = placeCards(layout, width)
  if (!cards) return false
  return cards.every((card) => seatCardPixelWidth(card, width, layout) >= SEAT_CARD_MIN_PIXEL_WIDTH)
}

/**
 * The card width for this box and how many seats it holds: seats whose cards all clear the title, the
 * seats and each other while staying at least `SEAT_CARD_MIN_PIXEL_WIDTH` wide. One width serves every
 * count, so the cards do not change size as people join; the width that holds the most seats wins, the
 * larger one on a tie. Past the capacity the 3D table is not offered: seats give way, not legibility.
 */
export function seatCardPlan(
  box: Table3dBox,
  withGroups: boolean,
): { width: number; capacity: number } {
  const layouts = Array.from({ length: SEAT_COUNTS_CHECKED }, (_unused, index) =>
    table3dLayout({ seatCount: index + 1, box, withGroups }),
  )
  let best: { width: number; capacity: number } = { width: SEAT_CARD_WIDTH.min, capacity: 0 }
  for (const width of cardWidths()) {
    let capacity = 0
    while (
      capacity < layouts.length &&
      layouts[capacity]?.fits &&
      cardsFitAtFloor(layouts[capacity] as Table3dLayout, width)
    ) {
      capacity += 1
    }
    if (capacity > best.capacity) best = { width, capacity }
  }
  return best
}

/** Where each seat's card lies on the felt, in seat order (the viewer first). */
export function seatCardPositions(layout: CardLayoutInput, width: number): SeatRingPoint[] {
  return (
    placeCards(layout, width) ??
    // Should the width not clear everything, the cards still lie on the felt in front of their seats.
    seatRingPositions(layout.seats.length).map((seat) => {
      for (let sample = 0; sample < RAY_SAMPLES; sample += 1) {
        const share = 1 - sample / RAY_SAMPLES
        const card = { x: seat.x * share, z: seat.z * share }
        if (footprintOnFelt(card, width)) return card
      }
      return { x: 0, z: 0 }
    })
  )
}
