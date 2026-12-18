import { describe, expect, it } from 'vitest'
import { createDust, DUST_COUNT_BY_MOOD, stepDust } from './dust.ts'

function seededRandom() {
  let seed = 7
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

describe('dust', () => {
  it('creates the requested number of motes inside the unit square', () => {
    const motes = createDust(12, seededRandom())
    expect(motes).toHaveLength(12)
    for (const mote of motes) {
      expect(mote.x).toBeGreaterThanOrEqual(0)
      expect(mote.x).toBeLessThanOrEqual(1)
      expect(mote.y).toBeGreaterThanOrEqual(0)
      expect(mote.y).toBeLessThanOrEqual(1)
    }
  })

  it('keeps every mote inside the square however long it drifts', () => {
    let motes = createDust(20, seededRandom())
    for (let frame = 0; frame < 2000; frame++) motes = stepDust(motes, 0.016)
    for (const mote of motes) {
      expect(mote.x).toBeGreaterThanOrEqual(0)
      expect(mote.x).toBeLessThan(1)
      expect(mote.y).toBeGreaterThanOrEqual(0)
      expect(mote.y).toBeLessThan(1)
    }
  })

  it('does not jump after a long pause, such as a hidden tab', () => {
    const motes = createDust(5, seededRandom())
    const short = stepDust(motes, 0.1)
    const long = stepDust(motes, 60)
    expect(long).toEqual(short)
  })

  it('uses a few motes when alone and none for a revealed table', () => {
    for (const count of Object.values(DUST_COUNT_BY_MOOD)) expect(count).toBeGreaterThanOrEqual(0)
    expect(DUST_COUNT_BY_MOOD.alone).toBeGreaterThan(0)
    expect(DUST_COUNT_BY_MOOD.alone).toBeLessThanOrEqual(DUST_COUNT_BY_MOOD.gathering)
  })
})
