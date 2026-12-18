import { PHASE, ROUND_EASTER_EGG } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { EASTER_EGG_DELAY_MS, UNANIMOUS_CARD_LANDING_MS } from '../easter-egg-timing.ts'
import { easterEggSoundPlan, revealCueDue, votesAdded, voteTickDue } from './room-sound-plan.ts'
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

describe('voteTickDue', () => {
  it('ticks when the count rose during voting', () => {
    expect(voteTickDue(1, 2, PHASE.voting)).toBe(true)
  })

  it('stays silent on the first count the screen sees', () => {
    expect(voteTickDue(null, 2, PHASE.voting)).toBe(false)
  })

  it('stays silent outside voting, and when a reset drops the count', () => {
    expect(voteTickDue(1, 2, PHASE.revealed)).toBe(false)
    expect(voteTickDue(3, 0, PHASE.voting)).toBe(false)
  })
})

describe('revealCueDue', () => {
  it('rings when the reveal lands after a screen that was not revealed', () => {
    expect(revealCueDue(false, true)).toBe(true)
  })

  it('stays silent for a room that was already revealed when the screen opened', () => {
    expect(revealCueDue(null, true)).toBe(false)
  })

  it('stays silent while nothing changes or the round goes back to voting', () => {
    expect(revealCueDue(true, true)).toBe(false)
    expect(revealCueDue(true, false)).toBe(false)
    expect(revealCueDue(false, false)).toBe(false)
  })
})
