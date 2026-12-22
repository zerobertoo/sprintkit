import { describe, expect, it } from 'vitest'
import { POV_MIN_STAGE_HEIGHT, POV_UNAVAILABLE, povAvailability } from './availability.ts'
import { readStoredPovFlag } from './preference.ts'

const CAPABLE_INPUT = {
  webgl: true,
  narrow: false,
  seatCount: 6,
  systemReducedMotion: false,
  motionChoice: null,
  softwareRendering: false,
  renderingFailed: false,
  budgetTripped: false,
  stageHeight: 800,
}

describe('povAvailability', () => {
  it('needs a stage of at least the minimum height', () => {
    expect(povAvailability({ ...CAPABLE_INPUT, stageHeight: POV_MIN_STAGE_HEIGHT - 1 })).toEqual({
      available: false,
      reason: POV_UNAVAILABLE.stageTooShort,
    })
    expect(povAvailability({ ...CAPABLE_INPUT, stageHeight: 480 })).toEqual({ available: true })
  })

  it('seats at most 18 people', () => {
    expect(povAvailability({ ...CAPABLE_INPUT, seatCount: 19 })).toEqual({
      available: false,
      reason: POV_UNAVAILABLE.tooManySeats,
    })
  })

  it('keeps narrow screens on the 2D table', () => {
    expect(povAvailability({ ...CAPABLE_INPUT, narrow: true })).toEqual({
      available: false,
      reason: POV_UNAVAILABLE.narrow,
    })
  })

  it('reports a hard limit before the stage height', () => {
    expect(povAvailability({ ...CAPABLE_INPUT, webgl: false, stageHeight: 0 })).toEqual({
      available: false,
      reason: POV_UNAVAILABLE.noWebgl,
    })
  })
})

describe('readStoredPovFlag', () => {
  it('is on only for the enabled value', () => {
    expect(readStoredPovFlag({ getItem: () => 'enabled' })).toBe(true)
    expect(readStoredPovFlag({ getItem: () => null })).toBe(false)
  })

  it('is off when storage is unavailable', () => {
    expect(readStoredPovFlag(null)).toBe(false)
    expect(
      readStoredPovFlag({
        getItem: () => {
          throw new Error('blocked')
        },
      }),
    ).toBe(false)
  })
})
