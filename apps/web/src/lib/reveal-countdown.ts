import { REVEAL_COUNTDOWN_STEP_MS, REVEAL_COUNTDOWN_STEPS } from '@sprintkit/shared'

export function revealCountdownStep(remainingMs: number): number | null {
  if (remainingMs <= 0) return null
  return Math.min(Math.ceil(remainingMs / REVEAL_COUNTDOWN_STEP_MS), REVEAL_COUNTDOWN_STEPS)
}
