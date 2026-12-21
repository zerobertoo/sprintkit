import { describe, expect, it } from 'vitest'
import {
  SEAT_CARD_MIN_PIXEL_WIDTH,
  SEAT_CARD_WIDTH,
  seatCardDepth,
  seatCardFootprint,
  seatCardPixelWidth,
  seatCardPlan,
  seatCardPositions,
  seatCardScreenRect,
} from './seat-card-layout.ts'
import { seatRingPositions } from './seat-ring.ts'
import {
  rectAround,
  TABLE3D_FELT,
  TABLE3D_SEAT_CARD_RISE,
  table3dBoxSize,
  table3dLayout,
} from './table-layout.ts'

type Rect = ReturnType<typeof rectAround>

function overlaps(first: Rect, second: Rect): boolean {
  return (
    first.left < second.left + second.width &&
    second.left < first.left + first.width &&
    first.top < second.top + second.height &&
    second.top < first.top + first.height
  )
}

function insideFelt(x: number, z: number): boolean {
  const { halfWidth, halfDepth } = TABLE3D_FELT
  const endCenterX = halfWidth - halfDepth
  if (Math.abs(x) <= endCenterX) return Math.abs(z) <= halfDepth
  return Math.hypot(Math.abs(x) - endCenterX, z) <= halfDepth
}

// Every window the 3D table may open in that has a card width: narrow to wide, short to tall.
function* layoutsWithCards() {
  for (const columnWidth of [752, 1000, 1184, 1200]) {
    for (let viewportHeight = 700; viewportHeight <= 1400; viewportHeight += 50) {
      for (const withGroups of [false, true]) {
        const box = table3dBoxSize(columnWidth, viewportHeight, withGroups)
        const { width, capacity } = seatCardPlan(box, withGroups)
        for (let seatCount = 1; seatCount <= capacity; seatCount += 1) {
          const layout = table3dLayout({ seatCount, box, withGroups })
          if (layout.fits) {
            yield {
              layout,
              width,
              seatCount,
              label: `${columnWidth}x${viewportHeight} ${withGroups}`,
            }
          }
        }
      }
    }
  }
}

const roomyLayout = table3dLayout({
  seatCount: 9,
  box: table3dBoxSize(1200, 1200, false),
  withGroups: false,
})

describe('seatCardPlan', () => {
  it('picks one width per box, inside the allowed range', () => {
    const { width, capacity } = seatCardPlan(roomyLayout.box, false)
    expect(capacity).toBeGreaterThanOrEqual(9)
    expect(width).toBeLessThanOrEqual(SEAT_CARD_WIDTH.max)
    expect(width).toBeGreaterThanOrEqual(SEAT_CARD_WIDTH.min)
  })

  it('holds no seat in a box too short for any', () => {
    expect(seatCardPlan(table3dBoxSize(1200, 500, false), false).capacity).toBe(0)
  })

  it('offers no 3D card where even the largest clear card is under the floor, as at 800 wide', () => {
    expect(seatCardPlan(table3dBoxSize(752, 1000, false), false).capacity).toBe(0)
  })

  it('gives up seats before it shrinks a card under the pixel floor', () => {
    const squeezed = table3dBoxSize(1200, 1000, false)
    const fittingSeats = Array.from({ length: 18 }, (_unused, index) =>
      table3dLayout({ seatCount: index + 1, box: squeezed, withGroups: false }),
    ).filter((layout) => layout.fits).length
    const { width, capacity } = seatCardPlan(squeezed, false)
    expect(capacity).toBeGreaterThan(0)
    expect(fittingSeats).toBeGreaterThan(capacity)
    for (let seatCount = 1; seatCount <= capacity; seatCount += 1) {
      const layout = table3dLayout({ seatCount, box: squeezed, withGroups: false })
      for (const card of seatCardPositions(layout, width)) {
        expect(seatCardPixelWidth(card, width, layout)).toBeGreaterThanOrEqual(
          SEAT_CARD_MIN_PIXEL_WIDTH,
        )
      }
    }
  })
})
describe('seatCardPositions', () => {
  const { width } = seatCardPlan(roomyLayout.box, false)

  it('gives every seat one card, the viewer first at the bottom centre of the felt', () => {
    const cards = seatCardPositions(roomyLayout, width)
    expect(cards).toHaveLength(9)
    expect(cards[0]?.x).toBeCloseTo(0)
    expect(cards[0]?.z).toBeGreaterThan(0)
  })

  it('puts each card between its seat and the centre of the table', () => {
    const seats = seatRingPositions(9)
    seatCardPositions(roomyLayout, width).forEach((card, index) => {
      const seat = seats[index]
      if (!seat) throw new Error('missing seat')
      expect(Math.hypot(card.x, card.z)).toBeLessThan(Math.hypot(seat.x, seat.z))
      expect(card.x * seat.z - card.z * seat.x).toBeCloseTo(0, 6)
      expect(card.x * seat.x + card.z * seat.z).toBeGreaterThan(0)
    })
  })

  it('keeps the proportions of a playing card', () => {
    expect(width / seatCardDepth(width)).toBeCloseTo(63 / 91, 3)
  })
})

describe('the cards on every window that has them', () => {
  it('stay on the felt, bounce, shake and outline included', () => {
    for (const { layout, width, seatCount, label } of layoutsWithCards()) {
      for (const card of seatCardPositions(layout, width)) {
        const footprint = seatCardFootprint(card, width)
        for (const x of [footprint.minX, footprint.maxX]) {
          for (const z of [footprint.minZ, footprint.maxZ]) {
            expect(insideFelt(x, z), `${label}, ${seatCount} seats`).toBe(true)
          }
        }
      }
    }
  })

  it('never lie over another card, the title or a seat', () => {
    let checked = 0
    for (const { layout, width, seatCount, label } of layoutsWithCards()) {
      const cardRects = seatCardPositions(layout, width).map((card) =>
        seatCardScreenRect(card, width, layout),
      )
      const centerRect = rectAround(layout.center, layout.centerSize)
      const seatSize = {
        width: layout.seatSize.width,
        height: layout.seatSize.height - TABLE3D_SEAT_CARD_RISE,
      }
      const seatRects = layout.seats.map((seat) => rectAround(seat, seatSize))
      cardRects.forEach((rect, index) => {
        const where = `${label}, ${seatCount} seats, card ${index}`
        expect(overlaps(rect, centerRect), `${where} over the title`).toBe(false)
        for (const seatRect of seatRects) {
          expect(overlaps(rect, seatRect), `${where} under a seat`).toBe(false)
        }
        for (const other of cardRects.slice(index + 1)) {
          expect(overlaps(rect, other), `${where} over another card`).toBe(false)
        }
      })
      checked += 1
    }
    expect(checked).toBeGreaterThan(50)
  })
})
