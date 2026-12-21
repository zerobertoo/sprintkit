export type SeatSide = 'top' | 'bottom' | 'left' | 'right'

export type SeatsBySide = Record<SeatSide, number[]>

// The room column (up to 1152px at the 1200px page width) fits 18 compact seats.
export const MAX_SEATS_AROUND_TABLE_ON_DESKTOP = 18

export const COMPACT_SEATS_FROM = 9

// Seat info column (w-28, or w-24 when compact), card (w-10) and gaps, in pixels.
const SEAT_INFO_WIDTH = 112
const COMPACT_SEAT_INFO_WIDTH = 96
const SEAT_CARD_WIDTH = 40 + 8
const ROW_GAP = 12
export const NARROW_TABLE_MIN_WIDTH = 26 * 16
// Wide enough for the table's title and its controls to sit side by side.
export const WIDE_TABLE_MIN_WIDTH = 44 * 16
const TABLE_COLUMN_GAP = 16

/**
 * Splits seats around the table: the ends grow with the crowd (up to 4 each) and the rest is
 * shared between the long sides, with the viewer (index 0) always in the middle of the bottom.
 * Seats go clockwise from the viewer, so neighbors in the list sit next to each other.
 * @param total number of participants, viewer first
 * @returns participant indexes per side, in visual order (left to right, top to bottom)
 */
export function seatsBySide(total: number): SeatsBySide {
  if (total <= 0) return { top: [], bottom: [], left: [], right: [] }
  const perEnd = total <= 2 ? 0 : total >= 16 ? 4 : Math.min(3, Math.round(total / 5))
  const longSides = total - 2 * perEnd
  const balancedBottom = Math.ceil(longSides / 2)
  // An odd bottom row keeps the viewer exactly at the centre; the top row takes or gives the difference.
  const bottomCount =
    balancedBottom % 2 === 1
      ? balancedBottom
      : longSides - balancedBottom >= 2
        ? balancedBottom + 1
        : balancedBottom - 1
  const topCount = longSides - bottomCount
  const bottomLeftCount = Math.floor((bottomCount - 1) / 2)
  const bottomRightCount = bottomCount - 1 - bottomLeftCount

  let cursor = 1
  const take = (count: number) => {
    const indexes = Array.from({ length: count }, (_, offset) => cursor + offset)
    cursor += count
    return indexes
  }
  const bottomLeft = take(bottomLeftCount)
  const left = take(perEnd)
  const top = take(topCount)
  const right = take(perEnd)
  const bottomRight = take(bottomRightCount)

  return {
    bottom: [...bottomLeft.reverse(), 0, ...bottomRight.reverse()],
    left: left.reverse(),
    top,
    right,
  }
}

/**
 * Minimum width, in pixels, for the seats to fit around the table without overlapping.
 * @param sides result of seatsBySide
 * @param compact whether seats use the narrower info column (from COMPACT_SEATS_FROM people)
 * @param tableMinWidth narrowest the table may be, in pixels
 * @returns width needed by the side columns plus the widest row
 */
export function requiredTableLayoutWidth(
  sides: SeatsBySide,
  compact: boolean,
  tableMinWidth = NARROW_TABLE_MIN_WIDTH,
): number {
  const infoWidth = compact ? COMPACT_SEAT_INFO_WIDTH : SEAT_INFO_WIDTH
  const rowSeats = Math.max(sides.top.length, sides.bottom.length)
  const tableWidth = Math.max(tableMinWidth, rowSeats * (infoWidth + ROW_GAP))
  const sideWidth = sides.left.length > 0 ? infoWidth + SEAT_CARD_WIDTH + TABLE_COLUMN_GAP : 0
  return tableWidth + 2 * sideWidth
}

// Seat column with its status lines, the table's own minimum height and the gap between rows, in pixels.
const SEAT_HEIGHT = 100
// With groups: the badge row under each name (16px line plus 2px margin), and the results block (48px) with the 24px gap above it.
const GROUP_BADGE_ROW_HEIGHT = 18
export const GROUP_RESULTS_BLOCK_HEIGHT = 72
const SEAT_COLUMN_GAP = 8
const TABLE_ROW_GAP = 12
const WIDE_TABLE_MIN_HEIGHT = 208
// Header, the deck pinned at the bottom (about 176px) and the room's breathing space under both.
const HEADER_HEIGHT = 63
const DECK_HEIGHT = 176
const BOTTOM_GAP = 32

/** Top space of the room, which grows with the screen: clamp(1.5rem, 7svh, 5rem) in pixels. */
export function roomTopSpace(viewportHeight: number): number {
  return Math.min(80, Math.max(24, viewportHeight * 0.07))
}

/**
 * Height the seats-around-the-table layout takes: a row of seats above and below, and in the middle the
 * table or the tallest side column.
 */
export function requiredTableLayoutHeight(sides: SeatsBySide, withGroups = false): number {
  const seatHeight = withGroups ? SEAT_HEIGHT + GROUP_BADGE_ROW_HEIGHT : SEAT_HEIGHT
  const tallestSide = Math.max(sides.left.length, sides.right.length)
  const sideColumn =
    tallestSide > 0 ? tallestSide * seatHeight + (tallestSide - 1) * SEAT_COLUMN_GAP : 0
  const topRow = sides.top.length > 0 ? seatHeight + TABLE_ROW_GAP : 0
  const bottomRow = sides.bottom.length > 0 ? seatHeight + TABLE_ROW_GAP : 0
  const resultsBlock = withGroups ? GROUP_RESULTS_BLOCK_HEIGHT : 0
  return topRow + Math.max(WIDE_TABLE_MIN_HEIGHT, sideColumn) + bottomRow + resultsBlock
}

/** Height left for the table between the header and the pinned deck, in pixels. */
export function tableAreaHeight(viewportHeight: number): number {
  return viewportHeight - HEADER_HEIGHT - roomTopSpace(viewportHeight) - DECK_HEIGHT - BOTTOM_GAP
}

/**
 * Whether the seats-around-the-table layout fits between the header and the pinned deck at this screen height.
 * Measured instead of a fixed breakpoint, so a 768px laptop keeps the real table when it has the room for it.
 */
export function tableFitsViewportHeight(
  sides: SeatsBySide,
  viewportHeight: number,
  withGroups = false,
): boolean {
  return requiredTableLayoutHeight(sides, withGroups) <= tableAreaHeight(viewportHeight)
}
