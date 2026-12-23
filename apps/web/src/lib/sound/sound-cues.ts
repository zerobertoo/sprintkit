export const SOUND_CUE = {
  handSignal: 'handSignal',
  contextSignal: 'contextSignal',
  timeSignal: 'timeSignal',
  gavelThud: 'gavelThud',
  arrival: 'arrival',
  vote: 'vote',
  reveal: 'reveal',
  unanimous: 'unanimous',
  nobodyKnows: 'nobodyKnows',
  timerEnd: 'timerEnd',
} as const
export type SoundCue = (typeof SOUND_CUE)[keyof typeof SOUND_CUE]

export interface CueNote {
  frequency: number
  offsetSeconds: number
  durationSeconds: number
  peakGain: number
  wave: OscillatorType
}

interface CueDefinition {
  notes: readonly CueNote[]
  silencedByCalm: boolean
  minGapMs: number
  // Cues with the same key share one cooldown, so they never play over each other.
  cooldownKey?: string
}

function note(
  frequency: number,
  offsetSeconds: number,
  durationSeconds: number,
  peakGain: number,
  wave: OscillatorType = 'sine',
): CueNote {
  return { frequency, offsetSeconds, durationSeconds, peakGain, wave }
}

// Calm spares only the timer end: it is a deadline cue, not decoration.
export const SOUND_CUE_DEFINITIONS: Record<SoundCue, CueDefinition> = {
  // Two knocks, like at a door.
  handSignal: {
    notes: [note(330, 0, 0.07, 0.11, 'triangle'), note(330, 0.14, 0.07, 0.11, 'triangle')],
    silencedByCalm: true,
    minGapMs: 600,
    cooldownKey: 'signal',
  },
  // Rises like a question.
  contextSignal: {
    notes: [note(587.33, 0, 0.14, 0.09), note(880, 0.14, 0.26, 0.09)],
    silencedByCalm: true,
    minGapMs: 600,
    cooldownKey: 'signal',
  },
  // A clock: tick, tock, tick, tock.
  timeSignal: {
    notes: [
      note(1400, 0, 0.05, 0.06, 'triangle'),
      note(1050, 0.16, 0.05, 0.06, 'triangle'),
      note(1400, 0.32, 0.05, 0.06, 'triangle'),
      note(1050, 0.48, 0.05, 0.06, 'triangle'),
    ],
    silencedByCalm: true,
    minGapMs: 600,
    cooldownKey: 'signal',
  },
  gavelThud: {
    notes: [note(110, 0, 0.14, 0.11), note(72, 0.03, 0.22, 0.11)],
    silencedByCalm: true,
    minGapMs: 300,
  },
  arrival: {
    notes: [note(392, 0, 0.16, 0.08), note(523.25, 0.12, 0.22, 0.08)],
    silencedByCalm: true,
    minGapMs: 600,
  },
  vote: {
    notes: [note(520, 0, 0.06, 0.07, 'triangle')],
    silencedByCalm: true,
    minGapMs: 80,
  },
  reveal: {
    notes: [note(329.63, 0, 0.18, 0.1), note(493.88, 0.1, 0.3, 0.1)],
    silencedByCalm: true,
    minGapMs: 0,
  },
  unanimous: {
    notes: [note(523.25, 0, 0.16, 0.1), note(659.25, 0.1, 0.16, 0.1), note(783.99, 0.2, 0.35, 0.1)],
    silencedByCalm: true,
    minGapMs: 0,
  },
  nobodyKnows: {
    notes: [note(392, 0, 0.2, 0.09), note(329.63, 0.16, 0.34, 0.09)],
    silencedByCalm: true,
    minGapMs: 0,
  },
  timerEnd: {
    notes: [
      note(659.25, 0, 0.6, 0.36),
      note(783.99, 0.22, 0.6, 0.36),
      note(987.77, 0.44, 0.6, 0.36),
    ],
    silencedByCalm: false,
    minGapMs: 0,
  },
}

export function isCueAudible(cue: SoundCue, state: { muted: boolean; calm: boolean }): boolean {
  if (state.muted) return false
  return !(state.calm && SOUND_CUE_DEFINITIONS[cue].silencedByCalm)
}

export function isCueOffCooldown(
  lastPlayedAt: number | undefined,
  now: number,
  minGapMs: number,
): boolean {
  return lastPlayedAt === undefined || now - lastPlayedAt >= minGapMs
}
