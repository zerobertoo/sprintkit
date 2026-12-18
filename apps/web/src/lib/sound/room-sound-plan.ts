import { ROUND_EASTER_EGG, type RoundEasterEgg } from '@sprintkit/shared'
import { EASTER_EGG_DELAY_MS, UNANIMOUS_CARD_LANDING_MS } from '../easter-egg-timing.ts'
import { SOUND_CUE, type SoundCue } from './sound-cues.ts'

export function votesAdded(previousVoted: number, currentVoted: number): boolean {
  return currentVoted > previousVoted
}

interface EasterEggSoundPlan {
  cue: SoundCue
  delayMs: number
}

const EASTER_EGG_SOUND_PLAN: Record<RoundEasterEgg, EasterEggSoundPlan> = {
  [ROUND_EASTER_EGG.unanimous]: {
    cue: SOUND_CUE.unanimous,
    delayMs: EASTER_EGG_DELAY_MS + UNANIMOUS_CARD_LANDING_MS,
  },
  [ROUND_EASTER_EGG.nobodyKnows]: { cue: SOUND_CUE.nobodyKnows, delayMs: EASTER_EGG_DELAY_MS },
}

export function easterEggSoundPlan(easterEgg: RoundEasterEgg | null): EasterEggSoundPlan | null {
  return easterEgg ? EASTER_EGG_SOUND_PLAN[easterEgg] : null
}
