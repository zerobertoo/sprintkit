import { isCueOffCooldown, SOUND_CUE_DEFINITIONS, type SoundCue } from './sound-cues.ts'

const MASTER_GAIN = 0.5
const SILENT_GAIN = 0.0001
const ATTACK_SECONDS = 0.03

interface SoundEngine {
  unlock: () => void
  play: (cue: SoundCue) => void
}

type AudioContextConstructor = new () => AudioContext

/**
 * @param AudioContextClass - injected so tests need no browser; undefined means no audio support
 * @param now - the clock used to throttle repeated cues
 */
export function createSoundEngine(
  AudioContextClass: AudioContextConstructor | undefined,
  now: () => number = Date.now,
): SoundEngine {
  let context: AudioContext | null = null
  let master: GainNode | null = null
  const lastPlayedAt = new Map<SoundCue, number>()

  // Browsers only allow audio after a user gesture, so the context is born on the first click, tap or key.
  function unlock() {
    if (!AudioContextClass) return
    try {
      if (!context) {
        context = new AudioContextClass()
        master = context.createGain()
        master.gain.value = MASTER_GAIN
        master.connect(context.destination)
      }
      if (context.state === 'suspended') context.resume().catch(() => {})
    } catch {
      context = null
      master = null
    }
  }

  function play(cue: SoundCue) {
    if (!context || !master || context.state !== 'running') return
    const { notes, minGapMs } = SOUND_CUE_DEFINITIONS[cue]
    const playedAt = now()
    if (!isCueOffCooldown(lastPlayedAt.get(cue), playedAt, minGapMs)) return
    lastPlayedAt.set(cue, playedAt)
    try {
      const start = context.currentTime
      for (const sound of notes) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const noteStart = start + sound.offsetSeconds
        const noteEnd = noteStart + sound.durationSeconds
        oscillator.type = sound.wave
        oscillator.frequency.value = sound.frequency
        gain.gain.setValueAtTime(SILENT_GAIN, noteStart)
        gain.gain.exponentialRampToValueAtTime(sound.peakGain, noteStart + ATTACK_SECONDS)
        gain.gain.exponentialRampToValueAtTime(SILENT_GAIN, noteEnd)
        oscillator.connect(gain).connect(master)
        oscillator.start(noteStart)
        oscillator.stop(noteEnd + 0.05)
      }
    } catch {
      // An audio failure must never break the screen.
    }
  }

  return { unlock, play }
}

export const soundEngine = createSoundEngine(
  typeof window === 'undefined' ? undefined : window.AudioContext,
)
