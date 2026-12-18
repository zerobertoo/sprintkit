import { REACTION_KINDS } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  createBurstLimiter,
  particlesActive,
  REACTION_PARTICLE_SPECS,
} from './reaction-particles.ts'

describe('REACTION_PARTICLE_SPECS', () => {
  it('has a modest, distinct-looking spec for every reaction', () => {
    const shapes = new Set<string>()
    for (const kind of REACTION_KINDS) {
      const spec = REACTION_PARTICLE_SPECS[kind]
      expect(spec.count).toBeGreaterThanOrEqual(6)
      expect(spec.count).toBeLessThanOrEqual(16)
      expect(spec.colorTokens.length).toBeGreaterThan(0)
      shapes.add(spec.shape)
    }
    expect(shapes.size).toBeGreaterThan(1)
  })

  it('never gives two reactions the same shape and colors, since the bubble no longer names them', () => {
    const looks = REACTION_KINDS.map((kind) => {
      const { shape, colorTokens } = REACTION_PARTICLE_SPECS[kind]
      return `${shape}:${colorTokens.join(',')}`
    })
    expect(new Set(looks).size).toBe(REACTION_KINDS.length)
  })
})

describe('createBurstLimiter', () => {
  it('refuses a burst past the per-second limit and allows it a second later', () => {
    const limiter = createBurstLimiter({ maxPerSecond: 4, maxInAir: 1000 })
    for (let burst = 0; burst < 4; burst++) expect(limiter.tryStart(1000 + burst, 5)).toBe(true)
    expect(limiter.tryStart(1500, 5)).toBe(false)
    expect(limiter.tryStart(2100, 5)).toBe(true)
  })

  it('refuses a burst that would put too many particles in the air until some finish', () => {
    const limiter = createBurstLimiter({ maxPerSecond: 100, maxInAir: 20 })
    expect(limiter.tryStart(0, 12)).toBe(true)
    expect(limiter.tryStart(10, 12)).toBe(false)
    limiter.finish(12)
    expect(limiter.tryStart(20, 12)).toBe(true)
  })
})

describe('particlesActive', () => {
  const base = { calm: false, seatCount: 5, tabVisible: true, tripped: false }

  it('is on when nothing turns it off', () => {
    expect(particlesActive(base)).toBe(true)
  })

  it('is off in calm, over the ambient cap, in a hidden tab and once the budget tripped', () => {
    expect(particlesActive({ ...base, calm: true })).toBe(false)
    expect(particlesActive({ ...base, seatCount: 16 })).toBe(false)
    expect(particlesActive({ ...base, seatCount: 15 })).toBe(true)
    expect(particlesActive({ ...base, tabVisible: false })).toBe(false)
    expect(particlesActive({ ...base, tripped: true })).toBe(false)
  })
})

describe('createBurstLimiter.releaseAll', () => {
  it('frees every particle still counted as in the air', () => {
    const limiter = createBurstLimiter({ maxPerSecond: 10, maxInAir: 20 })
    expect(limiter.tryStart(0, 16)).toBe(true)
    expect(limiter.tryStart(2000, 16)).toBe(false)
    limiter.releaseAll()
    expect(limiter.tryStart(2000, 16)).toBe(true)
  })
})
