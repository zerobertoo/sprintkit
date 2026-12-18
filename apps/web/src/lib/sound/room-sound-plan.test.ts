import { ROUND_EASTER_EGG } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { EASTER_EGG_DELAY_MS, UNANIMOUS_CARD_LANDING_MS } from '../easter-egg-timing.ts'
import { easterEggSoundPlan, votesAdded } from './room-sound-plan.ts'
import { SOUND_CUE } from './sound-cues.ts'

describe('votesAdded', () => {
  it('is true only when the number of votes rose', () => {
    expect(votesAdded(2, 3)).toBe(true)
    expect(votesAdded(0, 1)).toBe(true)
    expect(votesAdded(3, 3)).toBe(false)
    expect(votesAdded(3, 0)).toBe(false)
  })
})

describe('easterEggSoundPlan', () => {
  it('rings the unanimous cue when the big card lands', () => {
    expect(easterEggSoundPlan(ROUND_EASTER_EGG.unanimous)).toEqual({
      cue: SOUND_CUE.unanimous,
      delayMs: EASTER_EGG_DELAY_MS + UNANIMOUS_CARD_LANDING_MS,
    })
  })

  it('rings the nobody-knows cue as the scene starts', () => {
    expect(easterEggSoundPlan(ROUND_EASTER_EGG.nobodyKnows)).toEqual({
      cue: SOUND_CUE.nobodyKnows,
      delayMs: EASTER_EGG_DELAY_MS,
    })
  })

  it('plays nothing extra for an ordinary round', () => {
    expect(easterEggSoundPlan(null)).toBeNull()
  })
})
