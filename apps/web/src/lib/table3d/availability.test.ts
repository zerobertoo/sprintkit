import { describe, expect, it } from 'vitest'
import { MOTION_LEVEL } from '../motion/motion-level.ts'
import { MAX_SEATS_AROUND_TABLE_ON_DESKTOP } from '../seat-layout.ts'
import { resolveTable3dState, TABLE3D_UNAVAILABLE, table3dAvailability } from './availability.ts'

const CAPABLE_INPUT = {
  webgl: true,
  narrow: false,
  seatCount: 6,
  systemReducedMotion: false,
  motionChoice: null,
  softwareRendering: false,
  renderingFailed: false,
  budgetTripped: false,
  layoutFits: true,
}

describe('table3dAvailability', () => {
  it('is available when nothing blocks it', () => {
    expect(table3dAvailability(CAPABLE_INPUT)).toEqual({ available: true })
  })

  it('is unavailable without WebGL', () => {
    expect(table3dAvailability({ ...CAPABLE_INPUT, webgl: false })).toEqual({
      available: false,
      reason: TABLE3D_UNAVAILABLE.noWebgl,
    })
  })

  it('is unavailable when the browser renders on the CPU', () => {
    expect(table3dAvailability({ ...CAPABLE_INPUT, softwareRendering: true })).toEqual({
      available: false,
      reason: TABLE3D_UNAVAILABLE.softwareRendering,
    })
  })

  it('is unavailable once the 3D view failed or lost its context', () => {
    expect(table3dAvailability({ ...CAPABLE_INPUT, renderingFailed: true })).toEqual({
      available: false,
      reason: TABLE3D_UNAVAILABLE.renderingFailed,
    })
  })

  it('is unavailable on a narrow screen', () => {
    expect(table3dAvailability({ ...CAPABLE_INPUT, narrow: true })).toEqual({
      available: false,
      reason: TABLE3D_UNAVAILABLE.narrow,
    })
  })

  it('allows exactly the desktop seat limit and blocks one more', () => {
    expect(
      table3dAvailability({
        ...CAPABLE_INPUT,
        seatCount: MAX_SEATS_AROUND_TABLE_ON_DESKTOP,
      }),
    ).toEqual({ available: true })
    expect(
      table3dAvailability({
        ...CAPABLE_INPUT,
        seatCount: MAX_SEATS_AROUND_TABLE_ON_DESKTOP + 1,
      }),
    ).toEqual({ available: false, reason: TABLE3D_UNAVAILABLE.tooManySeats })
  })

  it('is unavailable when the system asks for reduced motion and there is no choice', () => {
    expect(table3dAvailability({ ...CAPABLE_INPUT, systemReducedMotion: true })).toEqual({
      available: false,
      reason: TABLE3D_UNAVAILABLE.reducedMotion,
    })
  })

  it('lets an explicit motion choice override the system reduced motion', () => {
    for (const choice of Object.values(MOTION_LEVEL)) {
      expect(
        table3dAvailability({
          ...CAPABLE_INPUT,
          systemReducedMotion: true,
          motionChoice: choice,
        }),
      ).toEqual({ available: true })
    }
  })

  it('ignores the motion choice when the system does not ask for reduced motion', () => {
    expect(
      table3dAvailability({
        ...CAPABLE_INPUT,
        motionChoice: MOTION_LEVEL.calm,
      }),
    ).toEqual({ available: true })
  })

  it('is unavailable once the frame budget tripped', () => {
    expect(table3dAvailability({ ...CAPABLE_INPUT, budgetTripped: true })).toEqual({
      available: false,
      reason: TABLE3D_UNAVAILABLE.trippedBudget,
    })
  })

  it('is unavailable when the seats do not fit around the 3D table in this column', () => {
    expect(table3dAvailability({ ...CAPABLE_INPUT, layoutFits: false })).toEqual({
      available: false,
      reason: TABLE3D_UNAVAILABLE.layoutDoesNotFit,
    })
  })

  it('reports reasons in a fixed order: webgl, software, seats, narrow, motion, failure, budget, layout', () => {
    const everythingWrong = {
      webgl: false,
      narrow: true,
      seatCount: MAX_SEATS_AROUND_TABLE_ON_DESKTOP + 1,
      systemReducedMotion: true,
      motionChoice: null,
      softwareRendering: true,
      renderingFailed: true,
      budgetTripped: true,
      layoutFits: false,
    }
    const expectedOrder = [
      [{ webgl: false }, TABLE3D_UNAVAILABLE.noWebgl],
      [{ softwareRendering: true }, TABLE3D_UNAVAILABLE.softwareRendering],
      [{ seatCount: MAX_SEATS_AROUND_TABLE_ON_DESKTOP + 1 }, TABLE3D_UNAVAILABLE.tooManySeats],
      [{ narrow: true }, TABLE3D_UNAVAILABLE.narrow],
      [{ systemReducedMotion: true }, TABLE3D_UNAVAILABLE.reducedMotion],
      [{ renderingFailed: true }, TABLE3D_UNAVAILABLE.renderingFailed],
      [{ budgetTripped: true }, TABLE3D_UNAVAILABLE.trippedBudget],
      [{ layoutFits: false }, TABLE3D_UNAVAILABLE.layoutDoesNotFit],
    ] as const
    // Each step clears the reason reported before it, so the next one in line shows.
    let remaining = everythingWrong
    for (const [blocker, reason] of expectedOrder) {
      expect(table3dAvailability(remaining)).toEqual({ available: false, reason })
      const cleared = Object.keys(blocker).map((key) => [
        key,
        CAPABLE_INPUT[key as keyof typeof CAPABLE_INPUT],
      ])
      remaining = { ...remaining, ...Object.fromEntries(cleared) }
    }
    expect(table3dAvailability(remaining)).toEqual({ available: true })
  })
})

describe('resolveTable3dState', () => {
  it('is active when enabled and available', () => {
    expect(resolveTable3dState({ ...CAPABLE_INPUT, enabled: true })).toEqual({
      active: true,
      available: true,
      reason: null,
    })
  })

  it('is available but inactive when not enabled', () => {
    expect(resolveTable3dState({ ...CAPABLE_INPUT, enabled: false })).toEqual({
      active: false,
      available: true,
      reason: null,
    })
  })

  it('is inactive and carries the reason when enabled but unavailable', () => {
    expect(resolveTable3dState({ ...CAPABLE_INPUT, enabled: true, narrow: true })).toEqual({
      active: false,
      available: false,
      reason: TABLE3D_UNAVAILABLE.narrow,
    })
  })

  it('turns the 3D table off while the seats do not fit, and back on once they do', () => {
    expect(resolveTable3dState({ ...CAPABLE_INPUT, enabled: true, layoutFits: false })).toEqual({
      active: false,
      available: false,
      reason: TABLE3D_UNAVAILABLE.layoutDoesNotFit,
    })
    expect(resolveTable3dState({ ...CAPABLE_INPUT, enabled: true, layoutFits: true })).toEqual({
      active: true,
      available: true,
      reason: null,
    })
  })

  it('is active again once the seat count drops back under the limit', () => {
    const crowded = resolveTable3dState({
      ...CAPABLE_INPUT,
      enabled: true,
      seatCount: MAX_SEATS_AROUND_TABLE_ON_DESKTOP + 1,
    })
    expect(crowded).toEqual({
      active: false,
      available: false,
      reason: TABLE3D_UNAVAILABLE.tooManySeats,
    })
    expect(
      resolveTable3dState({
        ...CAPABLE_INPUT,
        enabled: true,
        seatCount: MAX_SEATS_AROUND_TABLE_ON_DESKTOP,
      }),
    ).toEqual({ active: true, available: true, reason: null })
  })
})
