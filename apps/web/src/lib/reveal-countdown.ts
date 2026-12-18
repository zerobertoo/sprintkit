import type { RevealCountdownView } from '@sprintkit/shared'
import { REVEAL_COUNTDOWN_STEP_MS, REVEAL_COUNTDOWN_STEPS } from '@sprintkit/shared'

export function revealCountdownStep(remainingMs: number): number | null {
  if (remainingMs <= 0) return null
  return Math.min(Math.ceil(remainingMs / REVEAL_COUNTDOWN_STEP_MS), REVEAL_COUNTDOWN_STEPS)
}

// The server's `endsAt` and the device clock never meet: only the span the server announced is used, measured from arrival.
export function remainingRevealMs(
  reveal: RevealCountdownView,
  arrivedAtMs: number,
  nowMs: number,
): number {
  return reveal.endsAt - reveal.serverNow - (nowMs - arrivedAtMs)
}
