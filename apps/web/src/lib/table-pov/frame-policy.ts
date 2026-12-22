import { createAnimationFrameBudget } from '../table3d/animation-frame-budget.ts'

export const FRAME_RATE = {
  full: 'full',
  idle: 'idle',
  demand: 'demand',
  paused: 'paused',
} as const
export type FrameRate = (typeof FRAME_RATE)[keyof typeof FRAME_RATE]

export const IDLE_FRAMES_PER_SECOND = 30

// Frames can be seconds apart on a still stage; an animation that took that as its step would jump.
export const MAX_ANIMATION_STEP_SECONDS = 1 / IDLE_FRAMES_PER_SECOND

export function frameRateFor({
  moving,
  idle,
  calm,
  tabVisible,
}: {
  // The camera, a card or a character is on its way somewhere.
  moving: boolean
  // Something sways in place.
  idle: boolean
  calm: boolean
  tabVisible: boolean
}): FrameRate {
  if (!tabVisible) return FRAME_RATE.paused
  if (moving) return FRAME_RATE.full
  return idle && !calm ? FRAME_RATE.idle : FRAME_RATE.demand
}

export const POV_BUDGET_LEVEL = { ok: 'ok', reduced: 'reduced', off: 'off' } as const
export type PovBudgetLevel = (typeof POV_BUDGET_LEVEL)[keyof typeof POV_BUDGET_LEVEL]

/**
 * Judges the stage in two steps: slow frames first ask for a lighter scene, and if that one is still
 * slow, for no scene at all. Only full-rate frames say anything about speed.
 */
export function createPovBudget(): {
  record: (gapMs: number, rate: FrameRate) => PovBudgetLevel
} {
  let budget = createAnimationFrameBudget()
  let level: PovBudgetLevel = POV_BUDGET_LEVEL.ok

  return {
    record(gapMs, rate) {
      if (level === POV_BUDGET_LEVEL.off || rate !== FRAME_RATE.full) return level
      budget.markAnimating()
      if (!budget.record(gapMs)) return level
      level = level === POV_BUDGET_LEVEL.ok ? POV_BUDGET_LEVEL.reduced : POV_BUDGET_LEVEL.off
      // The lighter scene gets its own window and warm-up.
      budget = createAnimationFrameBudget()
      return level
    },
  }
}
