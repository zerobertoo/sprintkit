import { REACTION_KINDS } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  isCueAudible,
  isCueOffCooldown,
  REACTION_CUE,
  SOUND_CUE,
  SOUND_CUE_DEFINITIONS,
  type SoundCue,
} from './sound-cues.ts'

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

  it('maps each reaction to its own cue', () => {
    const cues: SoundCue[] = REACTION_KINDS.map((kind) => REACTION_CUE[kind])
    expect(new Set(cues).size).toBe(REACTION_KINDS.length)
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
