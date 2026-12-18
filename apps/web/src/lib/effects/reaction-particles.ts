import type { ReactionKind } from '@sprintkit/shared'
import { MAX_AMBIENT_SEATS } from '../ambient-life.ts'

export const PARTICLE_SHAPE = {
  heart: 'heart',
  star: 'star',
  circle: 'circle',
  square: 'square',
} as const
export type ParticleShape = (typeof PARTICLE_SHAPE)[keyof typeof PARTICLE_SHAPE]

interface ReactionParticleSpec {
  shape: ParticleShape
  count: number
  spread: number
  // Design tokens read at fire time, so the colors follow the theme.
  colorTokens: string[]
}

export const REACTION_PARTICLE_SPECS: Record<ReactionKind, ReactionParticleSpec> = {
  agree: {
    shape: PARTICLE_SHAPE.circle,
    count: 8,
    spread: 50,
    colorTokens: ['--primary', '--olive'],
  },
  love: {
    shape: PARTICLE_SHAPE.heart,
    count: 9,
    spread: 60,
    colorTokens: ['--danger', '--avatar-peach'],
  },
  funny: {
    shape: PARTICLE_SHAPE.star,
    count: 10,
    spread: 75,
    colorTokens: ['--avatar-mint', '--primary'],
  },
  celebrate: {
    shape: PARTICLE_SHAPE.square,
    count: 16,
    spread: 85,
    colorTokens: ['--primary', '--olive', '--avatar-mint', '--avatar-peach'],
  },
  look: { shape: PARTICLE_SHAPE.circle, count: 6, spread: 35, colorTokens: ['--olive'] },
}

interface BurstLimiterOptions {
  maxPerSecond?: number
  maxInAir?: number
}

export function createBurstLimiter({ maxPerSecond = 4, maxInAir = 40 }: BurstLimiterOptions = {}): {
  tryStart: (now: number, count: number) => boolean
  finish: (count: number) => void
  releaseAll: () => void
} {
  let starts: number[] = []
  let inAir = 0

  return {
    tryStart(now, count) {
      starts = starts.filter((startedAt) => now - startedAt < 1000)
      if (starts.length >= maxPerSecond || inAir + count > maxInAir) return false
      starts.push(now)
      inAir += count
      return true
    },
    finish(count) {
      inAir = Math.max(0, inAir - count)
    },
    releaseAll() {
      inAir = 0
    },
  }
}

interface ParticlesInput {
  calm: boolean
  seatCount: number
  tabVisible: boolean
  tripped: boolean
}

export function particlesActive({ calm, seatCount, tabVisible, tripped }: ParticlesInput): boolean {
  return !calm && seatCount <= MAX_AMBIENT_SEATS && tabVisible && !tripped
}
