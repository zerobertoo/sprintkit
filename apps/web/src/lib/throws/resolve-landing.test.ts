import { THROW_AIM } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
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
  it("starts from the thrower's seat", () => {
    const { from } = resolveLanding(seatAim('ana'), lookup, Math.random, 'bia')
    expect(from).toEqual(seatCenters.bia)
  })

  it('lands a seat throw on the centre of that seat', () => {
    const { to } = resolveLanding(seatAim('ana'), lookup, Math.random, 'nobody')
    expect(to).toEqual(seatCenters.ana)
  })

  it('falls back to the centre of the table when the seat is not on screen', () => {
    const { to } = resolveLanding(seatAim('ghost'), lookup, Math.random, 'nobody')
    expect(to).toEqual({ x: 600, y: 400 })
  })

  it('lands a table throw inside the table, clear of every seat', () => {
    const random = seededRandom(7)
    for (let draw = 0; draw < 200; draw += 1) {
      const { to } = resolveLanding({ type: THROW_AIM.table }, lookup, random, 'nobody')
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
        const { from, to } = resolveLanding(aim, lookup, random, 'nobody')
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
      'nobody',
    )
    expect(to).toEqual({ x: 600, y: 400 })
  })
})
