import { PHASE, type Phase, ROUND_EASTER_EGG, type RoundEasterEgg } from '@sprintkit/shared'
import { EASTER_EGG_DELAY_MS, UNANIMOUS_CARD_LANDING_MS } from '../easter-egg-timing.ts'
import { SOUND_CUE, type SoundCue } from './sound-cues.ts'

export function newVoterIds(previous: readonly string[], current: readonly string[]): string[] {
  const before = new Set(previous)
  return current.filter((id) => !before.has(id))
}

/** `previousVoterIds` is null on the first list the screen sees, which never ticks. */
export function voteTickDue(
  previousVoterIds: readonly string[] | null,
  currentVoterIds: readonly string[],
  phase: Phase,
): boolean {
  return (
    previousVoterIds !== null &&
    phase === PHASE.voting &&
    newVoterIds(previousVoterIds, currentVoterIds).length > 0
  )
}

/** `wasRevealed` is null on the first render, so joining a revealed room stays silent. */
export function revealCueDue(wasRevealed: boolean | null, revealed: boolean): boolean {
  return wasRevealed === false && revealed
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
