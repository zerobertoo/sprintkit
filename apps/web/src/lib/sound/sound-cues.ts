import type { ReactionKind } from '@sprintkit/shared'

export const SOUND_CUE = {
  reactionAgree: 'reactionAgree',
  reactionLove: 'reactionLove',
  reactionFunny: 'reactionFunny',
  reactionCelebrate: 'reactionCelebrate',
  reactionLook: 'reactionLook',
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
  reactionAgree: {
    notes: [note(587.33, 0, 0.14, 0.09), note(783.99, 0.07, 0.18, 0.09)],
    silencedByCalm: true,
    minGapMs: 150,
  },
  reactionLove: {
    notes: [note(523.25, 0, 0.2, 0.09), note(659.25, 0.1, 0.28, 0.09)],
    silencedByCalm: true,
    minGapMs: 150,
  },
  reactionFunny: {
    notes: [note(880, 0, 0.08, 0.08, 'triangle'), note(1174.66, 0.08, 0.1, 0.08, 'triangle')],
    silencedByCalm: true,
    minGapMs: 150,
  },
  reactionCelebrate: {
    notes: [
      note(659.25, 0, 0.12, 0.09),
      note(830.61, 0.08, 0.12, 0.09),
      note(987.77, 0.16, 0.22, 0.09),
    ],
    silencedByCalm: true,
    minGapMs: 150,
  },
  reactionLook: {
    notes: [note(440, 0, 0.12, 0.07, 'triangle')],
    silencedByCalm: true,
    minGapMs: 150,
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

export const REACTION_CUE: Record<ReactionKind, SoundCue> = {
  agree: SOUND_CUE.reactionAgree,
  love: SOUND_CUE.reactionLove,
  funny: SOUND_CUE.reactionFunny,
  celebrate: SOUND_CUE.reactionCelebrate,
  look: SOUND_CUE.reactionLook,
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
