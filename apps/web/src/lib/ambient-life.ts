import type { MotionLevel } from './motion/motion-level.ts'

export const MAX_AMBIENT_SEATS = 12
export const AMBIENT_CYCLE_SECONDS = 4

interface AmbientInput {
  level: MotionLevel
  seatCount: number
  tabVisible: boolean
}

/** Ambient motion runs only in full mode, on a small table and in a visible tab. */
export function isAmbientActive({ level, seatCount, tabVisible }: AmbientInput): boolean {
  return level === 'full' && seatCount <= MAX_AMBIENT_SEATS && tabVisible
}

/** Spreads the breathing phase evenly, so the seats never inhale together. */
export function breathingDelayFor(index: number, seatCount: number): number {
  if (seatCount <= 0) return 0
  return ((index % seatCount) / seatCount) * AMBIENT_CYCLE_SECONDS
}
