import { describe, expect, it } from 'vitest'
import { SOUND_CUE, SOUND_CUE_DEFINITIONS } from './sound-cues.ts'
import { createSoundEngine } from './sound-engine.ts'

interface FakeOscillator {
  frequency: { value: number }
  stoppedAt: number | null
}

function fakeAudio(initialState: AudioContextState = 'running') {
  const oscillators: FakeOscillator[] = []
  const contexts: { state: AudioContextState; resumed: number; masterGain: number | null }[] = []
  const destination = { kind: 'destination' }

  class FakeContext {
    currentTime = 0
    state: AudioContextState = initialState
    destination = destination
    resumed = 0
    masterGain: number | null = null
    constructor() {
      contexts.push(this)
    }
    resume() {
      this.resumed += 1
      this.state = 'running'
      return Promise.resolve()
    }
    createGain() {
      const gain = {
        gain: {
          value: 1,
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect: (target: unknown) => {
          if (target === destination && contexts[0]) contexts[0].masterGain = gain.gain.value
          return target
        },
      }
      return gain
    }
    createOscillator() {
      const oscillator = {
        type: 'sine',
        frequency: { value: 0 },
        stoppedAt: null as number | null,
        connect: (target: unknown) => target,
        start() {},
        stop(at: number) {
          oscillator.stoppedAt = at
        },
      }
      oscillators.push(oscillator)
      return oscillator
    }
  }

  return {
    AudioContextClass: FakeContext as unknown as new () => AudioContext,
    oscillators,
    contexts,
  }
}

describe('createSoundEngine', () => {
  it('stays silent and creates no context before the first gesture', () => {
    const audio = fakeAudio()
    const engine = createSoundEngine(audio.AudioContextClass)
    engine.play(SOUND_CUE.vote)
    expect(audio.contexts).toHaveLength(0)
    expect(audio.oscillators).toHaveLength(0)
  })

  it('plays one oscillator per note after unlock, each stopped after its tail', () => {
    const audio = fakeAudio()
    const engine = createSoundEngine(audio.AudioContextClass)
    engine.unlock()
    engine.play(SOUND_CUE.unanimous)
    const { notes } = SOUND_CUE_DEFINITIONS.unanimous
    expect(audio.oscillators.map((oscillator) => oscillator.frequency.value)).toEqual(
      notes.map((note) => note.frequency),
    )
    for (const [index, oscillator] of audio.oscillators.entries()) {
      expect(oscillator.stoppedAt).toBeGreaterThan(
        notes[index]?.offsetSeconds ?? Number.POSITIVE_INFINITY,
      )
    }
  })

  it('drops a repeat of the same cue inside its minimum gap', () => {
    let clock = 1000
    const audio = fakeAudio()
    const engine = createSoundEngine(audio.AudioContextClass, () => clock)
    engine.unlock()
    engine.play(SOUND_CUE.reactionLove)
    clock += 50
    engine.play(SOUND_CUE.reactionLove)
    expect(audio.oscillators).toHaveLength(SOUND_CUE_DEFINITIONS.reactionLove.notes.length)
    clock += 200
    engine.play(SOUND_CUE.reactionLove)
    expect(audio.oscillators).toHaveLength(SOUND_CUE_DEFINITIONS.reactionLove.notes.length * 2)
  })

  it('resumes a suspended context on unlock', () => {
    const audio = fakeAudio('suspended')
    const engine = createSoundEngine(audio.AudioContextClass)
    engine.unlock()
    expect(audio.contexts[0]?.resumed).toBe(1)
  })

  it('routes every cue through a quieter master gain', () => {
    const audio = fakeAudio()
    const engine = createSoundEngine(audio.AudioContextClass)
    engine.unlock()
    expect(audio.contexts[0]?.masterGain).toBe(0.5)
  })

  it('does nothing, and does not throw, without audio support', () => {
    const engine = createSoundEngine(undefined)
    expect(() => {
      engine.unlock()
      engine.play(SOUND_CUE.reveal)
    }).not.toThrow()
  })
})
