import { PHASE, type PokerRoomView, type RoundEasterEgg } from '@sprintkit/shared'
import { useEffect, useRef } from 'react'
import { easterEggSoundPlan, votesAdded } from '../lib/sound/room-sound-plan.ts'
import { SOUND_CUE } from '../lib/sound/sound-cues.ts'
import { useSound } from './use-sound.ts'

function votedCountOf(view: PokerRoomView): number {
  return view.participants.filter((participant) => participant.hasVoted).length
}

/**
 * Plays the poker room's own sounds: a tick when someone votes, and the reveal with its scene.
 * Joining a room that is already revealed stays silent, like the reveal animation does.
 */
export function useRoomSounds(
  view: PokerRoomView,
  revealed: boolean,
  easterEgg: RoundEasterEgg | null,
): void {
  const { play } = useSound()
  const playRef = useRef(play)
  playRef.current = play
  // A ref, so a result recalculated after the reveal (someone leaves) does not rerun the effect and cancel the scheduled scene sound.
  const easterEggRef = useRef(easterEgg)
  easterEggRef.current = easterEgg

  const votedCount = votedCountOf(view)
  const previousVoted = useRef<number | null>(null)
  useEffect(() => {
    const before = previousVoted.current
    previousVoted.current = votedCount
    if (before !== null && view.phase === PHASE.voting && votesAdded(before, votedCount)) {
      playRef.current(SOUND_CUE.vote)
    }
  }, [votedCount, view.phase])

  const wasRevealed = useRef<boolean | null>(null)
  useEffect(() => {
    const before = wasRevealed.current
    wasRevealed.current = revealed
    if (before !== false || !revealed) return
    playRef.current(SOUND_CUE.reveal)
    const plan = easterEggSoundPlan(easterEggRef.current)
    if (!plan) return
    const timer = setTimeout(() => playRef.current(plan.cue), plan.delayMs)
    return () => clearTimeout(timer)
  }, [revealed])
}
