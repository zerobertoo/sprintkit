import {
  PHASE,
  type Phase,
  ROUND_EASTER_EGG,
  type RoundEasterEgg,
  type SignalKind,
} from '@sprintkit/shared'
import { easterEggDelayMs, UNANIMOUS_CARD_LANDING_MS } from '../easter-egg-timing.ts'
import { SOUND_CUE, type SoundCue } from './sound-cues.ts'

export function newVoterIds(previous: readonly string[], current: readonly string[]): string[] {
  const before = new Set(previous)
  return current.filter((id) => !before.has(id))
}

/** `previousVoterIds` is null on the first list the screen sees, which never ticks. */
export function voteTickDue(
  previousVoterIds: readonly string[] | null,
  currentVoterIds: readonly string[],
  phase: Phase,
): boolean {
  return (
    previousVoterIds !== null &&
    phase === PHASE.voting &&
    newVoterIds(previousVoterIds, currentVoterIds).length > 0
  )
}

export const SIGNAL_SOUND_CUE: Record<SignalKind, SoundCue> = {
  hand: SOUND_CUE.handSignal,
  context: SOUND_CUE.contextSignal,
  time: SOUND_CUE.timeSignal,
}

interface SignalHolder {
  id: string
  signal: SignalKind | null
}

export function signalsByParticipant(
  participants: readonly SignalHolder[],
): ReadonlyMap<string, SignalKind | null> {
  return new Map(participants.map(({ id, signal }) => [id, signal]))
}

interface SignalStep {
  baseline: ReadonlyMap<string, SignalKind | null> | null
  raised: SignalKind[]
}

/** Offline keeps the last view on screen, so it is no baseline: the first state after a reconnect only sets one. */
export function signalStep(
  previous: ReadonlyMap<string, SignalKind | null> | null,
  online: boolean,
  participants: readonly SignalHolder[],
  viewerId: string,
): SignalStep {
  if (!online) return { baseline: null, raised: [] }
  return {
    baseline: signalsByParticipant(participants),
    raised: raisedSignals(previous, participants, viewerId),
  }
}

/**
 * The signals that someone other than the viewer just went to, from nothing or from another one, each kind once.
 * `previous` is null on the first list the screen sees, and a participant missing from it just arrived,
 * so a signal raised before joining stays silent.
 */
export function raisedSignals(
  previous: ReadonlyMap<string, SignalKind | null> | null,
  participants: readonly SignalHolder[],
  viewerId: string,
): SignalKind[] {
  if (previous === null) return []
  const raised = participants.flatMap(({ id, signal }) =>
    id !== viewerId && signal !== null && previous.has(id) && previous.get(id) !== signal
      ? [signal]
      : [],
  )
  return [...new Set(raised)]
}

/** `wasRevealed` is null on the first render, so joining a revealed room stays silent. */
export function revealCueDue(wasRevealed: boolean | null, revealed: boolean): boolean {
  return wasRevealed === false && revealed
}

interface EasterEggSoundPlan {
  cue: SoundCue
  delayMs: number
}

const EASTER_EGG_SOUND_CUE: Record<RoundEasterEgg, { cue: SoundCue; landingMs: number }> = {
  [ROUND_EASTER_EGG.unanimous]: { cue: SOUND_CUE.unanimous, landingMs: UNANIMOUS_CARD_LANDING_MS },
  [ROUND_EASTER_EGG.nobodyKnows]: { cue: SOUND_CUE.nobodyKnows, landingMs: 0 },
}

export function easterEggSoundPlan(
  easterEgg: RoundEasterEgg | null,
  seatCount: number,
): EasterEggSoundPlan | null {
  if (!easterEgg) return null
  const { cue, landingMs } = EASTER_EGG_SOUND_CUE[easterEgg]
  return { cue, delayMs: easterEggDelayMs(seatCount) + landingMs }
}
