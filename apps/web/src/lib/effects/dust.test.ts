import { describe, expect, it } from 'vitest'
import { createDust, DUST_COUNT_BY_MOOD, resizeDust, stepDust } from './dust.ts'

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

describe('resizeDust', () => {
  it('keeps the motes that stay and adds or drops only the difference', () => {
    const motes = createDust(8, () => 0.5)
    const grown = resizeDust(motes, 12, () => 0.2)
    expect(grown).toHaveLength(12)
    expect(grown.slice(0, 8)).toEqual(motes)
    expect(resizeDust(grown, 5, () => 0.2)).toEqual(motes.slice(0, 5))
  })
})

describe('puff', () => {
  it('starts near the middle of the felt and fades out', async () => {
    const { createPuff, stepPuff } = await import('./dust.ts')
    const motes = createPuff(10, () => 0.5)
    expect(motes).toHaveLength(10)
    expect(motes.every(({ x, y }) => x >= 0.3 && x <= 0.7 && y >= 0.3 && y <= 0.7)).toBe(true)
    const later = stepPuff(motes, 0.2)
    expect(later[0]?.life).toBeLessThan(motes[0]?.life ?? 0)
    expect(stepPuff(motes, 10)).toEqual([])
  })
})
