import { THROW_KINDS } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  arcPoint,
  armAngleAt,
  flinchAt,
  handPointAt,
  impactSecondsOf,
  isArmSwinging,
  isFlinching,
  latestElapsed,
  throwDurationSeconds,
  WINDUP_SECONDS,
} from './throw-motion.ts'

describe('armAngleAt', () => {
  it('rests before and after the throw', () => {
    expect(armAngleAt(-1)).toBe(0)
    expect(armAngleAt(0)).toBe(0)
    expect(armAngleAt(5)).toBe(0)
  })

  it('winds up back and overhead, then swings forward on release', () => {
    const wound = armAngleAt(0.25)
    expect(handPointAt(wound)[1]).toBeGreaterThan(1.25)
    expect(handPointAt(armAngleAt(WINDUP_SECONDS))[2]).toBeGreaterThan(handPointAt(wound)[2])
  })
})

describe('arcPoint', () => {
  it('starts and ends on the two points and rises between them', () => {
    expect(arcPoint([0, 1, 0], [2, 1, 2], 0, 0.5)).toEqual([0, 1, 0])
    expect(arcPoint([0, 1, 0], [2, 1, 2], 1, 0.5)).toEqual([2, 1, 2])
    expect(arcPoint([0, 1, 0], [2, 1, 2], 0.5, 0.5)).toEqual([1, 1.5, 1])
  })
})

describe('flinchAt', () => {
  it('is still before the hit and after it has settled', () => {
    expect(flinchAt(-0.1)).toBe(0)
    expect(flinchAt(1)).toBe(0)
  })

  it('kicks right after the hit and never past one', () => {
    expect(flinchAt(0.1)).toBeGreaterThan(0.5)
    for (let since = 0; since < 0.5; since += 0.01) {
      expect(Math.abs(flinchAt(since))).toBeLessThanOrEqual(1)
    }
  })
})

describe('what still moves', () => {
  it('counts the arm and the flinch only while they last', () => {
    expect(isArmSwinging(0.1)).toBe(true)
    expect(isArmSwinging(1)).toBe(false)
    expect(isFlinching(0.1)).toBe(true)
    expect(isFlinching(-1)).toBe(false)
    expect(isFlinching(1)).toBe(false)
  })
})

describe('latestElapsed', () => {
  it('takes the most recent moment already reached, so hits never add up', () => {
    expect(latestElapsed([1000, 1400, 9000], 1500)).toBeCloseTo(0.1)
  })

  it('is negative when nothing has happened yet', () => {
    expect(latestElapsed([9000], 1500)).toBeLessThan(0)
    expect(latestElapsed([], 1500)).toBeLessThan(0)
  })
})

describe('throwDurationSeconds', () => {
  it('outlasts the impact for every item', () => {
    for (const kind of THROW_KINDS) {
      expect(throwDurationSeconds(kind)).toBeGreaterThan(impactSecondsOf(kind))
    }
  })

  it('leaves the tomato splat on the table longer', () => {
    expect(throwDurationSeconds('tomato')).toBeGreaterThan(throwDurationSeconds('paper-ball') + 1)
  })
})
