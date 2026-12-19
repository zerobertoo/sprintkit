import { ROUND_EASTER_EGG, type RoundEasterEgg } from '@sprintkit/shared'
import { revealStaggerSeconds } from './effects/reveal-flip.ts'

// What a single card needs to flip and settle on its spring.
export const EASTER_EGG_MIN_DELAY_MS = 900

// The scene waits for the last seat's staggered flip, so a big table is not covered mid-turn.
export function easterEggDelayMs(seatCount: number): number {
  return EASTER_EGG_MIN_DELAY_MS + revealStaggerSeconds(seatCount - 1, seatCount) * 1000
}

export const EASTER_EGG_VISIBLE_MS: Record<RoundEasterEgg, number> = {
  [ROUND_EASTER_EGG.unanimous]: 3400,
  [ROUND_EASTER_EGG.nobodyKnows]: 3400,
}

// The big card of the unanimous scene springs in after 0.3s and settles around 0.9s.
export const UNANIMOUS_CARD_LANDING_MS = 900
