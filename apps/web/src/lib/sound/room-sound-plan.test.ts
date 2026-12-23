import { PHASE, ROUND_EASTER_EGG, SIGNAL_KINDS, type SignalKind } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { easterEggDelayMs, UNANIMOUS_CARD_LANDING_MS } from '../easter-egg-timing.ts'
import {
  easterEggSoundPlan,
  newVoterIds,
  raisedSignals,
  revealCueDue,
  signalStep,
  signalsByParticipant,
  voteTickDue,
} from './room-sound-plan.ts'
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

describe('raisedSignals', () => {
  const VIEWER = 'me'
  const raised = (entries: Record<string, SignalKind | null>) =>
    Object.entries(entries).map(([id, signal]) => ({ id, signal }))
  const snapshot = (entries: Record<string, SignalKind | null>) =>
    signalsByParticipant(raised(entries))

  it('reports a signal someone else raises', () => {
    const before = snapshot({ me: null, ana: null })
    expect(raisedSignals(before, raised({ me: null, ana: 'hand' }), VIEWER)).toEqual(['hand'])
  })

  it.each(SIGNAL_KINDS)('reports the %s signal', (kind) => {
    const before = snapshot({ ana: null })
    expect(raisedSignals(before, raised({ ana: kind }), VIEWER)).toEqual([kind])
  })

  it('reports each kind once when several people raise at the same time', () => {
    const before = snapshot({ ana: null, bob: null, cris: null })
    const after = raised({ ana: 'time', bob: 'hand', cris: 'time' })
    expect(raisedSignals(before, after, VIEWER)).toEqual(['time', 'hand'])
  })

  it('reports the new signal when someone switches', () => {
    const before = snapshot({ ana: 'hand' })
    expect(raisedSignals(before, raised({ ana: 'time' }), VIEWER)).toEqual(['time'])
  })

  it('stays silent for the first state after a reconnect, then reports later raises', () => {
    const online = signalStep(null, true, raised({ ana: null }), VIEWER)
    const dropped = signalStep(online.baseline, false, raised({ ana: null }), VIEWER)
    expect(dropped).toEqual({ baseline: null, raised: [] })
    const reconnected = signalStep(dropped.baseline, true, raised({ ana: 'hand' }), VIEWER)
    expect(reconnected.raised).toEqual([])
    const later = signalStep(
      reconnected.baseline,
      true,
      raised({ ana: 'hand', bob: 'time' }),
      VIEWER,
    )
    expect(later.raised).toEqual([])
    expect(
      signalStep(later.baseline, true, raised({ ana: 'hand', bob: 'context' }), VIEWER).raised,
    ).toEqual(['context'])
  })

  it("stays silent for the viewer's own signal", () => {
    const before = snapshot({ me: null })
    expect(raisedSignals(before, raised({ me: 'hand' }), VIEWER)).toEqual([])
  })

  it('stays silent when a signal is lowered or nothing changes', () => {
    const before = snapshot({ ana: 'hand', bob: null })
    expect(raisedSignals(before, raised({ ana: null, bob: null }), VIEWER)).toEqual([])
    expect(raisedSignals(before, raised({ ana: 'hand', bob: null }), VIEWER)).toEqual([])
  })

  it('stays silent on the first list the screen sees', () => {
    expect(raisedSignals(null, raised({ ana: 'hand' }), VIEWER)).toEqual([])
  })

  it('stays silent for someone who arrives already holding a signal', () => {
    const before = snapshot({ me: null })
    expect(raisedSignals(before, raised({ me: null, ana: 'hand' }), VIEWER)).toEqual([])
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
