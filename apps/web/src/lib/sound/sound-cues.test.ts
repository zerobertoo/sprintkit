import { describe, expect, it } from 'vitest'
import { isCueAudible, isCueOffCooldown, SOUND_CUE, SOUND_CUE_DEFINITIONS } from './sound-cues.ts'

const ALL_CUES = Object.values(SOUND_CUE)

describe('isCueAudible', () => {
  it('plays every cue when nothing silences it', () => {
    for (const cue of ALL_CUES) expect(isCueAudible(cue, { muted: false, calm: false })).toBe(true)
  })

  it('silences every cue, the timer end included, when muted', () => {
    for (const cue of ALL_CUES) expect(isCueAudible(cue, { muted: true, calm: false })).toBe(false)
  })

  it('lets calm silence everything except the timer end', () => {
    const audibleInCalm = ALL_CUES.filter((cue) => isCueAudible(cue, { muted: false, calm: true }))
    expect(audibleInCalm).toEqual([SOUND_CUE.timerEnd])
  })
})

describe('sound cue registry', () => {
  it('gives every cue at least one note and keeps the volume discreet', () => {
    for (const cue of ALL_CUES) {
      const { notes } = SOUND_CUE_DEFINITIONS[cue]
      expect(notes.length).toBeGreaterThan(0)
      const limit = cue === SOUND_CUE.timerEnd ? 0.36 : 0.12
      for (const note of notes) expect(note.peakGain).toBeLessThanOrEqual(limit)
    }
  })

  it('keeps every cue short except the timer end', () => {
    for (const cue of ALL_CUES) {
      const { notes } = SOUND_CUE_DEFINITIONS[cue]
      const end = Math.max(...notes.map((note) => note.offsetSeconds + note.durationSeconds))
      expect(end).toBeLessThanOrEqual(cue === SOUND_CUE.timerEnd ? 1.2 : 0.9)
    }
  })

  it('has no cue for reactions: only signals and room moments make a sound', () => {
    expect(Object.keys(SOUND_CUE_DEFINITIONS).sort()).toEqual(
      [
        SOUND_CUE.handSignal,
        SOUND_CUE.contextSignal,
        SOUND_CUE.timeSignal,
        SOUND_CUE.gavelThud,
        SOUND_CUE.arrival,
        SOUND_CUE.vote,
        SOUND_CUE.reveal,
        SOUND_CUE.unanimous,
        SOUND_CUE.nobodyKnows,
        SOUND_CUE.timerEnd,
      ].sort(),
    )
  })
})

describe('signal cues', () => {
  it('gives each signal a sound of its own, so it can be told apart by ear', () => {
    const tunes = [SOUND_CUE.handSignal, SOUND_CUE.contextSignal, SOUND_CUE.timeSignal].map((cue) =>
      JSON.stringify(SOUND_CUE_DEFINITIONS[cue].notes),
    )
    expect(new Set(tunes).size).toBe(tunes.length)
  })
})

describe('gavel thud', () => {
  it('is decoration: calm silences it and mute too', () => {
    expect(isCueAudible(SOUND_CUE.gavelThud, { muted: false, calm: true })).toBe(false)
    expect(isCueAudible(SOUND_CUE.gavelThud, { muted: true, calm: false })).toBe(false)
    expect(isCueAudible(SOUND_CUE.gavelThud, { muted: false, calm: false })).toBe(true)
  })
})

describe('isCueOffCooldown', () => {
  it('allows the first play', () => {
    expect(isCueOffCooldown(undefined, 0, 100)).toBe(true)
  })

  it('blocks a repeat inside the gap and allows it at the gap', () => {
    expect(isCueOffCooldown(0, 99, 100)).toBe(false)
    expect(isCueOffCooldown(0, 100, 100)).toBe(true)
  })
})
