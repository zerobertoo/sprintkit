import type { ThrowKind } from '@sprintkit/shared'
import { TABLE_HEIGHT } from './camera.ts'

export type Vector = [number, number, number]

export const WINDUP_SECONDS = 0.35
const ARM_RETURN_SECONDS = 0.35
const FLINCH_SECONDS = 0.5
const FADE_SECONDS = 0.7
// From the hit to lying still on the table.
export const DROP_SECONDS = 0.55
// How far out, in table radii, something dropped may come to rest.
const REST_REACH = 0.7

export const THROW_IMPACT = { bounce: 'bounce', burst: 'burst', splat: 'splat' } as const
export type ThrowImpact = (typeof THROW_IMPACT)[keyof typeof THROW_IMPACT]

interface PovThrowProfile {
  impact: ThrowImpact
  flightSeconds: number
  // What happens at the target once it gets there, fade included.
  aftermathSeconds: number
  // Height of the arc above the straight line, in world units.
  lift: number
  // Size while still in the hand and on the way.
  scale: number
  // Turns over in the air, instead of pointing where it goes.
  tumbles: boolean
  // Above the head of whoever it is aimed at.
  aimAbove: number
  // Height of its middle above the table while lying on it.
  restHeight: number
  // Size once lying there: what reads well in the air is too big on the felt.
  restScale: number
}

export const POV_THROWS: Record<ThrowKind, PovThrowProfile> = {
  'paper-plane': {
    impact: THROW_IMPACT.bounce,
    flightSeconds: 1.1,
    aftermathSeconds: 2.2,
    lift: 0.18,
    scale: 1.7,
    tumbles: false,
    aimAbove: 0,
    restHeight: 0.045,
    restScale: 1.1,
  },
  'paper-ball': {
    impact: THROW_IMPACT.bounce,
    flightSeconds: 0.75,
    aftermathSeconds: 2.2,
    lift: 0.3,
    scale: 1.4,
    tumbles: true,
    aimAbove: 0,
    restHeight: 0.1,
    restScale: 1.4,
  },
  tomato: {
    impact: THROW_IMPACT.splat,
    flightSeconds: 0.7,
    aftermathSeconds: 2.5,
    lift: 0.45,
    scale: 1.4,
    tumbles: true,
    aimAbove: 0,
    restHeight: 0,
    restScale: 1,
  },
  confetti: {
    impact: THROW_IMPACT.burst,
    flightSeconds: 0.75,
    aftermathSeconds: 3,
    lift: 0.25,
    scale: 1.2,
    tumbles: true,
    aimAbove: 0.08,
    restHeight: 0,
    restScale: 1,
  },
}

// The throwing arm, in the character's own space: the shoulder it turns on and the hand at rest.
export const THROW_SHOULDER: Vector = [-0.15, 1, -0.08]
const RESTING_HAND: Vector = [-0.157, TABLE_HEIGHT + 0.125, 0.265]

// Radians around the shoulder's x axis, as [seconds, angle]; negative lifts the hand.
const ARM_STOPS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.25, -2.2],
  [WINDUP_SECONDS, -1.2],
  [WINDUP_SECONDS + ARM_RETURN_SECONDS, 0],
]

export function armAngleAt(elapsed: number): number {
  for (let index = 1; index < ARM_STOPS.length; index += 1) {
    const [start, from] = ARM_STOPS[index - 1] as readonly [number, number]
    const [end, to] = ARM_STOPS[index] as readonly [number, number]
    if (elapsed >= start && elapsed <= end) {
      return from + ((to - from) * (elapsed - start)) / (end - start)
    }
  }
  return 0
}

export function isArmSwinging(elapsed: number): boolean {
  return elapsed >= 0 && elapsed < WINDUP_SECONDS + ARM_RETURN_SECONDS
}

export function isFlinching(sinceHit: number): boolean {
  return sinceHit >= 0 && sinceHit < FLINCH_SECONDS
}

export function handPointAt(angle: number): Vector {
  const [, y, z] = THROW_SHOULDER
  const up = RESTING_HAND[1] - y
  const forward = RESTING_HAND[2] - z
  return [
    RESTING_HAND[0],
    y + up * Math.cos(angle) - forward * Math.sin(angle),
    z + up * Math.sin(angle) + forward * Math.cos(angle),
  ]
}

export function arcPoint(from: Vector, to: Vector, progress: number, lift: number): Vector {
  const at = (axis: 0 | 1 | 2) => from[axis] + (to[axis] - from[axis]) * progress
  return [at(0), at(1) + lift * 4 * progress * (1 - progress), at(2)]
}

/** How hard someone is still shaking, from -1 to 1. */
export function flinchAt(sinceHit: number): number {
  if (!isFlinching(sinceHit)) return 0
  return Math.sin(sinceHit * Math.PI * 5) * (1 - sinceHit / FLINCH_SECONDS)
}

/** Seconds since the latest of these moments already reached, or -1 when none has been. */
export function latestElapsed(moments: readonly number[], nowMs: number): number {
  const past = moments.filter((moment) => moment <= nowMs)
  return past.length === 0 ? -1 : (nowMs - Math.max(...past)) / 1000
}

export function impactSecondsOf(kind: ThrowKind): number {
  return WINDUP_SECONDS + POV_THROWS[kind].flightSeconds
}

export function throwDurationSeconds(kind: ThrowKind): number {
  return impactSecondsOf(kind) + POV_THROWS[kind].aftermathSeconds
}

export function opacityAt(kind: ThrowKind, elapsed: number): number {
  return Math.min(1, Math.max(0, (throwDurationSeconds(kind) - elapsed) / FADE_SECONDS))
}

export function restSpotNear(
  x: number,
  z: number,
  { rx, rz }: { rx: number; rz: number },
): [number, number] {
  const out = Math.hypot(x / rx, z / rz)
  const pull = out > REST_REACH ? REST_REACH / out : 1
  return [x * pull, z * pull]
}
