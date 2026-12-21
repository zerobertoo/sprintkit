import { describe, expect, it } from 'vitest'
import { type BurstRequest, PARTY_VELOCITY_PER_FRAME_UNIT, toPartyBurst } from './confetti-burst.ts'

const viewport = { width: 1000, height: 800 }
const noScroll = { x: 0, y: 0 }

const request: BurstRequest = {
  particleCount: 50,
  spread: 70,
  startVelocity: 30,
  scalar: 1,
  origin: { x: 0.5, y: 0.25 },
  colors: ['#112233'],
}

describe('toPartyBurst', () => {
  it('puts the origin on the page, from a share of the screen', () => {
    expect(toPartyBurst(request, viewport, noScroll).target).toEqual({ x: 500, y: 200 })
  })

  it('adds how far the page is scrolled, because the library measures from the page', () => {
    expect(toPartyBurst(request, viewport, { x: 10, y: 300 }).target).toEqual({ x: 510, y: 500 })
  })

  it('turns the total opening into the deviation on each side', () => {
    expect(toPartyBurst(request, viewport, noScroll).options.spread).toBe(35)
  })

  it('turns velocity per frame into pixels per second', () => {
    expect(toPartyBurst(request, viewport, noScroll).options.startVelocity).toBe(
      30 * PARTY_VELOCITY_PER_FRAME_UNIT,
    )
  })

  it('keeps the count and the colors', () => {
    const { options } = toPartyBurst(request, viewport, noScroll)
    expect(options.count).toBe(50)
    expect(options.colors).toEqual(['#112233'])
  })

  it('scales the pieces with the scalar', () => {
    const { options } = toPartyBurst({ ...request, scalar: 0.5 }, viewport, noScroll)
    const sample = options.size as (context: { rng: () => number }) => number
    expect(sample({ rng: () => 0 })).toBeLessThan(
      (toPartyBurst(request, viewport, noScroll).options.size as typeof sample)({ rng: () => 0 }),
    )
  })

  it('leaves out the colors when none are given, so the library picks its own', () => {
    const { options } = toPartyBurst({ ...request, colors: [] }, viewport, noScroll)
    expect(options.colors).toBeUndefined()
  })
})
