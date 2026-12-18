import { PHASE, ROUND_EASTER_EGG } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { easterEggDelayMs, UNANIMOUS_CARD_LANDING_MS } from '../easter-egg-timing.ts'
import { easterEggSoundPlan, newVoterIds, revealCueDue, voteTickDue } from './room-sound-plan.ts'
import { SOUND_CUE } from './sound-cues.ts'

describe('newVoterIds', () => {
  it('lists who voted since the last update, not how many', () => {
    expect(newVoterIds(['a', 'b'], ['a', 'c'])).toEqual(['c'])
    expect(newVoterIds(['a'], ['a'])).toEqual([])
    expect(newVoterIds(['a', 'b'], [])).toEqual([])
  })
})

describe('easterEggSoundPlan', () => {
  it('rings the unanimous cue when the big card lands', () => {
    expect(easterEggSoundPlan(ROUND_EASTER_EGG.unanimous, 10)).toEqual({
      cue: SOUND_CUE.unanimous,
      delayMs: easterEggDelayMs(10) + UNANIMOUS_CARD_LANDING_MS,
    })
  })

  it('rings the nobody-knows cue as the scene starts', () => {
    expect(easterEggSoundPlan(ROUND_EASTER_EGG.nobodyKnows, 10)).toEqual({
      cue: SOUND_CUE.nobodyKnows,
      delayMs: easterEggDelayMs(10),
    })
  })

  it('plays nothing extra for an ordinary round', () => {
    expect(easterEggSoundPlan(null, 10)).toBeNull()
  })
})

describe('voteTickDue', () => {
  it('ticks when someone new voted during voting', () => {
    expect(voteTickDue(['a'], ['a', 'b'], PHASE.voting)).toBe(true)
  })

  it('ticks even when someone else dropped in the same update', () => {
    expect(voteTickDue(['a', 'b', 'c'], ['a', 'b', 'd'], PHASE.voting)).toBe(true)
  })

  it('stays silent on the first list the screen sees', () => {
    expect(voteTickDue(null, ['a', 'b'], PHASE.voting)).toBe(false)
  })

  it('stays silent outside voting, and when a reset empties the list', () => {
    expect(voteTickDue(['a'], ['a', 'b'], PHASE.revealed)).toBe(false)
    expect(voteTickDue(['a', 'b'], [], PHASE.voting)).toBe(false)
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
