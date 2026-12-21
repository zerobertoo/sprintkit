import { THROW_AIM } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { table3dBoxSize, table3dLayout } from '../table3d/table-layout.ts'
import { MIN_THROW_DISTANCE_RATIO } from './flight.ts'
import { type LandingLookup, resolveLanding, SEAT_CLEARANCE_PIXELS } from './resolve-landing.ts'

const viewport = { width: 1200, height: 800 }
const tableBox = { left: 300, top: 250, width: 600, height: 300 }
const seatCenters = { ana: { x: 400, y: 300 }, bia: { x: 800, y: 500 } }

const lookup: LandingLookup = {
  seatCenter: (participantId) => seatCenters[participantId as keyof typeof seatCenters] ?? null,
  seatCenters: Object.values(seatCenters),
  tableBox,
  viewport,
}

function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const seatAim = (participantId: string) => ({ type: THROW_AIM.seat, participantId }) as const
const diagonal = Math.hypot(viewport.width, viewport.height)

describe('resolveLanding', () => {
  it('lands a seat throw on the centre of that seat', () => {
    const { to } = resolveLanding(seatAim('ana'), lookup, Math.random)
    expect(to).toEqual(seatCenters.ana)
  })

  it('falls back to the centre of the table when the seat is not on screen', () => {
    const { to } = resolveLanding(seatAim('ghost'), lookup, Math.random)
    expect(to).toEqual({ x: 600, y: 400 })
  })

  it('lands a table throw inside the table, clear of every seat', () => {
    const random = seededRandom(7)
    for (let draw = 0; draw < 200; draw += 1) {
      const { to } = resolveLanding({ type: THROW_AIM.table }, lookup, random)
      expect(to.x).toBeGreaterThanOrEqual(tableBox.left)
      expect(to.x).toBeLessThanOrEqual(tableBox.left + tableBox.width)
      expect(to.y).toBeGreaterThanOrEqual(tableBox.top)
      expect(to.y).toBeLessThanOrEqual(tableBox.top + tableBox.height)
      for (const seat of lookup.seatCenters) {
        expect(Math.hypot(to.x - seat.x, to.y - seat.y)).toBeGreaterThanOrEqual(
          SEAT_CLEARANCE_PIXELS,
        )
      }
    }
  })

  it('always starts far enough from where it lands', () => {
    const random = seededRandom(11)
    const aims = [{ type: THROW_AIM.table } as const, seatAim('ana'), seatAim('bia')]
    for (let draw = 0; draw < 200; draw += 1) {
      for (const aim of aims) {
        const { from, to } = resolveLanding(aim, lookup, random)
        expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeGreaterThanOrEqual(
          MIN_THROW_DISTANCE_RATIO * diagonal,
        )
      }
    }
  })

  it('falls back to the centre of the screen without a table box', () => {
    const { to } = resolveLanding(
      { type: THROW_AIM.table },
      { ...lookup, tableBox: null, seatCenters: [] },
      Math.random,
    )
    expect(to).toEqual({ x: 600, y: 400 })
  })
})

describe('resolveLanding on the projected 3D table', () => {
  const pageViewport = { width: 1280, height: 1080 }
  const boxOrigin = { x: 40, y: 120 }
  const layout = table3dLayout({
    seatCount: 6,
    box: table3dBoxSize(1200, pageViewport.height, false),
    withGroups: false,
  })
  const seatIds = layout.seats.map((_seat, index) => `seat-${index}`)
  const pageSeats = layout.seats.map((seat) => ({
    x: seat.x + boxOrigin.x,
    y: seat.y + boxOrigin.y,
  }))
  const projectedLookup: LandingLookup = {
    seatCenter: (participantId) => pageSeats[seatIds.indexOf(participantId)] ?? null,
    seatCenters: pageSeats,
    tableBox: {
      left: layout.felt.left + boxOrigin.x,
      top: layout.felt.top + boxOrigin.y,
      width: layout.felt.width,
      height: layout.felt.height,
    },
    viewport: pageViewport,
  }

  it('has a layout to test against', () => {
    expect(layout.fits).toBe(true)
    expect(pageSeats).toHaveLength(6)
  })

  it('lands a seat throw on the projected centre of every seat', () => {
    seatIds.forEach((participantId, index) => {
      const { to } = resolveLanding(seatAim(participantId), projectedLookup, Math.random)
      expect(to).toEqual(pageSeats[index])
    })
  })

  it('keeps a table throw on the felt and clear of every projected seat', () => {
    const random = seededRandom(23)
    const { tableBox } = projectedLookup
    for (let draw = 0; draw < 300; draw += 1) {
      const { to } = resolveLanding({ type: THROW_AIM.table }, projectedLookup, random)
      expect(to.x).toBeGreaterThanOrEqual(tableBox?.left ?? Number.NaN)
      expect(to.x).toBeLessThanOrEqual((tableBox?.left ?? 0) + (tableBox?.width ?? 0))
      expect(to.y).toBeGreaterThanOrEqual(tableBox?.top ?? Number.NaN)
      expect(to.y).toBeLessThanOrEqual((tableBox?.top ?? 0) + (tableBox?.height ?? 0))
      for (const seat of pageSeats) {
        expect(Math.hypot(to.x - seat.x, to.y - seat.y)).toBeGreaterThanOrEqual(
          SEAT_CLEARANCE_PIXELS,
        )
      }
    }
  })

  it('steers a table throw around seats that crowd the projected felt', () => {
    const { tableBox } = projectedLookup
    const crowdingSeats = [
      ...pageSeats,
      { x: layout.center.x + boxOrigin.x, y: layout.center.y + boxOrigin.y },
      { x: (tableBox?.left ?? 0) + (tableBox?.width ?? 0) / 4, y: layout.center.y + boxOrigin.y },
    ]
    const random = seededRandom(5)
    for (let draw = 0; draw < 300; draw += 1) {
      const { to } = resolveLanding(
        { type: THROW_AIM.table },
        { ...projectedLookup, seatCenters: crowdingSeats },
        random,
      )
      for (const seat of crowdingSeats) {
        expect(Math.hypot(to.x - seat.x, to.y - seat.y)).toBeGreaterThanOrEqual(
          SEAT_CLEARANCE_PIXELS,
        )
      }
    }
  })
})
