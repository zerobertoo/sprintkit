import { describe, expect, it } from 'vitest'
import {
  AMBIENT_CYCLE_SECONDS,
  breathingDelayFor,
  isAmbientActive,
  MAX_AMBIENT_SEATS,
} from './ambient-life.ts'

describe('isAmbientActive', () => {
  const base = { calm: false, seatCount: 5, tabVisible: true }

  it('is on for full motion, a small table and a visible tab', () => {
    expect(isAmbientActive(base)).toBe(true)
    expect(isAmbientActive({ ...base, seatCount: MAX_AMBIENT_SEATS })).toBe(true)
  })

  it('is on at 15 seats and off at 16', () => {
    expect(isAmbientActive({ ...base, seatCount: 15 })).toBe(true)
    expect(isAmbientActive({ ...base, seatCount: 16 })).toBe(false)
  })

  it('is off in calm mode', () => {
    expect(isAmbientActive({ ...base, calm: true })).toBe(false)
  })

  it('is off for a crowded table', () => {
    expect(isAmbientActive({ ...base, seatCount: MAX_AMBIENT_SEATS + 1 })).toBe(false)
  })

  it('is off while the tab is hidden', () => {
    expect(isAmbientActive({ ...base, tabVisible: false })).toBe(false)
  })
})

describe('breathingDelayFor', () => {
  it('gives each seat its own phase inside one cycle', () => {
    const delays = Array.from({ length: 8 }, (_, index) => breathingDelayFor(index, 8))
    expect(new Set(delays).size).toBe(8)
    for (const delay of delays) {
      expect(delay).toBeGreaterThanOrEqual(0)
      expect(delay).toBeLessThan(AMBIENT_CYCLE_SECONDS)
    }
  })

  it('does not divide by zero for an empty table', () => {
    expect(breathingDelayFor(0, 0)).toBe(0)
  })
})
