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

  it('reports reasons in a fixed order: webgl, seats, narrow, motion, budget, layout', () => {
    const everythingWrong = {
      webgl: false,
      narrow: true,
      seatCount: MAX_SEATS_AROUND_TABLE_ON_DESKTOP + 1,
      systemReducedMotion: true,
      motionChoice: null,
      budgetTripped: true,
      layoutFits: false,
    }
    const expectedOrder = [
      [{}, TABLE3D_UNAVAILABLE.noWebgl],
      [{ webgl: true }, TABLE3D_UNAVAILABLE.tooManySeats],
      [{ webgl: true, seatCount: 6 }, TABLE3D_UNAVAILABLE.narrow],
      [{ webgl: true, seatCount: 6, narrow: false }, TABLE3D_UNAVAILABLE.reducedMotion],
      [
        {
          webgl: true,
          seatCount: 6,
          narrow: false,
          systemReducedMotion: false,
        },
        TABLE3D_UNAVAILABLE.trippedBudget,
      ],
      [
        {
          webgl: true,
          seatCount: 6,
          narrow: false,
          systemReducedMotion: false,
          budgetTripped: false,
        },
        TABLE3D_UNAVAILABLE.layoutDoesNotFit,
      ],
    ] as const
    for (const [fixes, reason] of expectedOrder) {
      expect(table3dAvailability({ ...everythingWrong, ...fixes })).toEqual({
        available: false,
        reason,
      })
    }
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
