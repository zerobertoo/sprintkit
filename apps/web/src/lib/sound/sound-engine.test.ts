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
  const gains: unknown[] = []
  let reachedMaster = 0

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
          if (target === gains[0]) reachedMaster += 1
          return target
        },
      }
      gains.push(gain)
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
    get reachedMaster() {
      return reachedMaster
    },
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
    engine.play(SOUND_CUE.handSignal)
    clock += 50
    engine.play(SOUND_CUE.handSignal)
    expect(audio.oscillators).toHaveLength(SOUND_CUE_DEFINITIONS.handSignal.notes.length)
    clock += 600
    engine.play(SOUND_CUE.handSignal)
    expect(audio.oscillators).toHaveLength(SOUND_CUE_DEFINITIONS.handSignal.notes.length * 2)
  })

  it('never plays one signal over another', () => {
    let clock = 1000
    const audio = fakeAudio()
    const engine = createSoundEngine(audio.AudioContextClass, () => clock)
    engine.unlock()
    engine.play(SOUND_CUE.timeSignal)
    clock += 100
    engine.play(SOUND_CUE.handSignal)
    expect(audio.oscillators).toHaveLength(SOUND_CUE_DEFINITIONS.timeSignal.notes.length)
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

  it('stays silent and keeps its cooldown free while the context is suspended', () => {
    let clock = 1000
    const audio = fakeAudio('suspended')
    const engine = createSoundEngine(audio.AudioContextClass, () => clock)
    engine.unlock()
    const context = audio.contexts[0]
    if (!context) throw new Error('no context was created')
    context.state = 'suspended'
    engine.play(SOUND_CUE.vote)
    expect(audio.oscillators).toHaveLength(0)
    context.state = 'running'
    clock += 1
    engine.play(SOUND_CUE.vote)
    expect(audio.oscillators).toHaveLength(SOUND_CUE_DEFINITIONS.vote.notes.length)
  })

  it('resumes a context the system interrupted', () => {
    const audio = fakeAudio()
    const engine = createSoundEngine(audio.AudioContextClass)
    engine.unlock()
    const context = audio.contexts[0]
    if (!context) throw new Error('no context was created')
    context.state = 'interrupted' as AudioContextState
    engine.unlock()
    expect(context.resumed).toBe(1)
  })

  it('survives a context that cannot be built', () => {
    const Broken = class {
      constructor() {
        throw new Error('no audio device')
      }
    } as unknown as new () => AudioContext
    const engine = createSoundEngine(Broken)
    expect(() => {
      engine.unlock()
      engine.play(SOUND_CUE.reveal)
    }).not.toThrow()
  })

  it('sends every note through the master gain', () => {
    const audio = fakeAudio()
    const engine = createSoundEngine(audio.AudioContextClass)
    engine.unlock()
    engine.play(SOUND_CUE.unanimous)
    expect(audio.reachedMaster).toBe(audio.oscillators.length)
  })
})
