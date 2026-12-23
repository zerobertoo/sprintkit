import type { PokerRoomView, RoundEasterEgg, SignalKind } from '@sprintkit/shared'
import { useEffect, useRef } from 'react'
import {
  easterEggSoundPlan,
  revealCueDue,
  SIGNAL_SOUND_CUE,
  signalStep,
  voteTickDue,
} from '../lib/sound/room-sound-plan.ts'
import { SOUND_CUE } from '../lib/sound/sound-cues.ts'
import { useRoomStore } from '../stores/room-store.ts'
import { useSound } from './use-sound.ts'

function voterIdsOf(view: PokerRoomView): string {
  return view.participants
    .filter((participant) => participant.hasVoted)
    .map((participant) => participant.id)
    .join(',')
}

/**
 * Plays the poker room's own sounds: a tick when someone votes, a sound of its own for each signal someone else raises, and the reveal with its scene.
 * Joining a room that is already revealed stays silent, like the reveal animation does.
 */
export function useRoomSounds(
  view: PokerRoomView,
  revealed: boolean,
  easterEgg: RoundEasterEgg | null,
): void {
  const { play } = useSound()
  const online = useRoomStore((state) => state.online)
  // A ref, so a result recalculated after the reveal (someone leaves) does not rerun the effect and cancel the scheduled scene sound.
  const easterEggRef = useRef(easterEgg)
  easterEggRef.current = easterEgg
  const seatCountRef = useRef(view.participants.length)
  seatCountRef.current = view.participants.length

  const voterIds = voterIdsOf(view)
  const previousVoterIds = useRef<string[] | null>(null)
  useEffect(() => {
    const current = voterIds === '' ? [] : voterIds.split(',')
    const before = previousVoterIds.current
    previousVoterIds.current = current
    if (voteTickDue(before, current, view.phase)) play(SOUND_CUE.vote)
  }, [voterIds, view.phase, play])

  const previousSignals = useRef<ReadonlyMap<string, SignalKind | null> | null>(null)
  const lastParticipants = useRef<PokerRoomView['participants'] | null>(null)
  useEffect(() => {
    // Coming back online reruns this with the stale list; only a state that arrived after it may set the baseline.
    if (online && lastParticipants.current === view.participants) return
    lastParticipants.current = view.participants
    const { baseline, raised } = signalStep(
      previousSignals.current,
      online,
      view.participants,
      view.viewerId,
    )
    previousSignals.current = baseline
    for (const signal of raised) play(SIGNAL_SOUND_CUE[signal])
  }, [online, view.participants, view.viewerId, play])

  const wasRevealed = useRef<boolean | null>(null)
  useEffect(() => {
    const before = wasRevealed.current
    wasRevealed.current = revealed
    if (!revealCueDue(before, revealed)) return
    play(SOUND_CUE.reveal)
    const plan = easterEggSoundPlan(easterEggRef.current, seatCountRef.current)
    if (!plan) return
    const timer = setTimeout(() => play(plan.cue), plan.delayMs)
    return () => clearTimeout(timer)
  }, [revealed, play])
}
