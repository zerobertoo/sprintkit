export type SeatSide = 'top' | 'bottom' | 'left' | 'right'

export type SeatsBySide = Record<SeatSide, number[]>

// The widest room column (about 936px at 1200px page width minus the results panel) fits 18 compact seats.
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
// Results column (15rem) plus the grid gap (1.5rem) beside the table on screens from 800px.
export const RESULTS_COLUMN_WIDTH = 15 * 16 + 24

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
  const bottomCount = Math.ceil(longSides / 2)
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
