import { ROUND_EASTER_EGG, type RoundEasterEgg } from '@sprintkit/shared'

export const EASTER_EGG_DELAY_MS = 900

export const EASTER_EGG_VISIBLE_MS: Record<RoundEasterEgg, number> = {
  [ROUND_EASTER_EGG.unanimous]: 1800,
  [ROUND_EASTER_EGG.nobodyKnows]: 3400,
}

// The big card of the unanimous scene springs in after 0.3s and settles around 0.9s.
export const UNANIMOUS_CARD_LANDING_MS = 900
