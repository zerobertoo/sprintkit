export type SeatSide = 'top' | 'bottom' | 'left' | 'right'

export type SeatsBySide = Record<SeatSide, number[]>

// The room column (up to 1152px at the 1200px page width) fits 18 compact seats.
export const MAX_SEATS_AROUND_TABLE_ON_DESKTOP = 18

export const COMPACT_SEATS_FROM = 9

export const MAX_SEATS_AROUND_TABLE_ON_PHONE = 12
// Past this many, the larger desktop faces would push the results of a reveal off the screen.
export const ROOMY_TABLE_MAX_SEATS = 15
// Two phone seat columns (w-[4.25rem]), the narrowest table between them and the gaps.
export const PHONE_TABLE_LAYOUT_MIN_WIDTH = 2 * 68 + 168 + 2 * 4

// Below the minimum the names stop being readable, so the page scrolls instead.
export const MIN_TABLE_SCALE = 0.75
export const COMFORTABLE_TABLE_SCALE = 1.25
export const MAX_TABLE_SCALE = 1.5
// Verdict figures and distribution under the table, in page pixels.
export const RESULTS_HEIGHT = 180

// Seat info column (w-28, or w-24 when compact), card (w-10) and gaps, in pixels.
const SEAT_INFO_WIDTH = 112
const COMPACT_SEAT_INFO_WIDTH = 96
const SEAT_CARD_WIDTH = 40 + 8
const ROW_GAP = 12
export const NARROW_TABLE_MIN_WIDTH = 26 * 16
// Used only where it fits, so tight windows keep the narrower table instead of shrinking further.
export const WIDE_TABLE_MIN_WIDTH = 30 * 16
const TABLE_COLUMN_GAP = 24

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
 * Splits seats around the upright table of a phone: the viewer alone at the bottom and the others
 * on the sides and top, clockwise, so the table grows downwards instead of sideways.
 * @param total number of participants, viewer first
 */
export function phoneSeatsBySide(total: number): SeatsBySide {
  if (total <= 0) return { top: [], bottom: [], left: [], right: [] }
  const others = total - 1
  const perSide = others <= 1 ? 0 : Math.min(4, Math.round(others / 3))
  const indexes = Array.from({ length: others }, (_, offset) => offset + 1)
  return {
    bottom: [0],
    left: indexes.slice(0, perSide).reverse(),
    top: indexes.slice(perSide, others - perSide),
    right: indexes.slice(others - perSide),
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
// The larger face of a roomy seat.
const ROOMY_SEAT_EXTRA_HEIGHT = 12
// With groups: the badge row under each name (16px line plus 2px margin).
const GROUP_BADGE_ROW_HEIGHT = 18
const SEAT_COLUMN_GAP = 16
const TABLE_ROW_GAP = 12
const TABLE_MIN_HEIGHT = 176
// The deck pinned at the bottom; reserved even when it shrinks, so the table never resizes on reveal.
const DECK_HEIGHT = 112
// With groups the deck also carries the turn notice.
const GROUP_DECK_HEIGHT = 136
// Desktop deck cards, to tell how many rows a long deck wraps into.
const DECK_CARD_WIDTH = 48
const DECK_CARD_GAP = 8
const DECK_SIDE_PADDING = 48
const DECK_ROW_HEIGHT = 76
const BOTTOM_GAP = 12
// Matches the stylesheet: on screens this short the deck scrolls with the page.
const UNPINNED_DECK_MAX_HEIGHT = 500
// The phone's deck is taller while it is open, and its seats are shorter than the desktop's.
const PHONE_DECK_HEIGHT = 200
// The rows above and below the table, with two-line names; a group name adds a line to each.
const PHONE_SEAT_ROWS_HEIGHT = { plain: 216, grouped: 252 }
const PHONE_TABLE_MIN_HEIGHT = 208
const PHONE_TABLE_MAX_HEIGHT = 360

/**
 * Height the seats-around-the-table layout takes: a row of seats above and below, and in the middle the
 * table or the tallest side column.
 */
export function requiredTableLayoutHeight(sides: SeatsBySide, withGroups = false): number {
  const total = sides.top.length + sides.bottom.length + sides.left.length + sides.right.length
  const seatHeight =
    SEAT_HEIGHT +
    (total <= ROOMY_TABLE_MAX_SEATS ? ROOMY_SEAT_EXTRA_HEIGHT : 0) +
    (withGroups ? GROUP_BADGE_ROW_HEIGHT : 0)
  const tallestSide = Math.max(sides.left.length, sides.right.length)
  const sideColumn =
    tallestSide > 0 ? tallestSide * seatHeight + (tallestSide - 1) * SEAT_COLUMN_GAP : 0
  const topRow = sides.top.length > 0 ? seatHeight + TABLE_ROW_GAP : 0
  const bottomRow = sides.bottom.length > 0 ? seatHeight + TABLE_ROW_GAP : 0
  return topRow + Math.max(TABLE_MIN_HEIGHT, sideColumn) + bottomRow
}

interface TableArea {
  viewportHeight: number
  tableTop: number
  withGroups?: boolean
  cardCount: number
  layoutWidth: number
}

/**
 * Height left for the table between where it starts on the page and the pinned deck.
 * @param viewportHeight window height in pixels
 * @param tableTop distance from the top of the page to the table, in pixels
 * @param cardCount cards in the deck
 * @param layoutWidth width the deck has to lay its cards in, in pixels
 */
export function tableAreaHeight({
  viewportHeight,
  tableTop,
  withGroups = false,
  cardCount,
  layoutWidth,
}: TableArea): number {
  const cardsPerRow = Math.max(
    1,
    Math.floor(
      (layoutWidth - 2 * DECK_SIDE_PADDING + DECK_CARD_GAP) / (DECK_CARD_WIDTH + DECK_CARD_GAP),
    ),
  )
  const extraRows = Math.max(0, Math.ceil(cardCount / cardsPerRow) - 1)
  const pinnedDeck = (withGroups ? GROUP_DECK_HEIGHT : DECK_HEIGHT) + extraRows * DECK_ROW_HEIGHT
  const deck = viewportHeight <= UNPINNED_DECK_MAX_HEIGHT ? 0 : pinnedDeck
  return viewportHeight - tableTop - deck - BOTTOM_GAP
}

interface TableFit {
  sides: SeatsBySide
  layoutWidth: number
  availableHeight: number
  compact?: boolean
  withGroups?: boolean
}

/**
 * How much the desktop table has to shrink (or may grow) to show everyone around it without scrolling,
 * so every screen keeps the same table instead of switching to another layout. Past the comfortable
 * size it only grows while the results of a reveal still fit, so revealing never rescales it. With
 * groups the results are taller, so it stops at the comfortable size.
 * @returns the scale, the space left above the table once scaled and whether the wider table fits
 */
export function fitTableToScreen({
  sides,
  layoutWidth,
  availableHeight,
  compact = false,
  withGroups = false,
}: TableFit): { scale: number; topSpace: number; wide: boolean } {
  const height = requiredTableLayoutHeight(sides, withGroups)
  const wide = requiredTableLayoutWidth(sides, compact, WIDE_TABLE_MIN_WIDTH) <= layoutWidth
  const tableMinWidth = wide ? WIDE_TABLE_MIN_WIDTH : NARROW_TABLE_MIN_WIDTH
  const widthScale = layoutWidth / requiredTableLayoutWidth(sides, compact, tableMinWidth)
  const comfortableScale = Math.min(COMFORTABLE_TABLE_SCALE, availableHeight / height)
  const heightScale = withGroups
    ? comfortableScale
    : Math.max(comfortableScale, (availableHeight - RESULTS_HEIGHT) / height)
  const scale = Math.max(MIN_TABLE_SCALE, Math.min(MAX_TABLE_SCALE, widthScale, heightScale))
  const spare = Math.max(0, availableHeight - height * scale)
  // A grown table moves up, leaving the room under it that the results need.
  const topSpace =
    scale > COMFORTABLE_TABLE_SCALE
      ? Math.max(0, Math.min(spare / 2, spare - RESULTS_HEIGHT))
      : spare / 2
  return { scale, topSpace: Math.round(topSpace), wide }
}

/**
 * The upright table of a phone grows with the screen, and what is still left is split above and below.
 * @param availableHeight height between the top of the table area and the bottom of the window
 */
export function fitPhoneTable(
  availableHeight: number,
  withGroups = false,
): { tableHeight: number; topSpace: number } {
  const seatRows = PHONE_SEAT_ROWS_HEIGHT[withGroups ? 'grouped' : 'plain']
  const area = availableHeight - PHONE_DECK_HEIGHT - BOTTOM_GAP
  const tableHeight = Math.max(
    PHONE_TABLE_MIN_HEIGHT,
    Math.min(PHONE_TABLE_MAX_HEIGHT, area - seatRows),
  )
  const spare = area - tableHeight - seatRows
  return { tableHeight: Math.round(tableHeight), topSpace: Math.round(Math.max(0, spare / 2)) }
}
