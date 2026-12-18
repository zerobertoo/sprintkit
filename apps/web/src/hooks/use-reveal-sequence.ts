import { PHASE, type Phase } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'

const COUNTDOWN_STEP_MS = 800
const COUNTDOWN_START = 3

interface RevealPoint {
  phase: Phase
  round: number
}

export function revealStartsCountdown(before: RevealPoint, now: RevealPoint): boolean {
  if (now.phase === PHASE.voting) return false
  return !(before.phase === PHASE.revealed && before.round === now.round)
}

// The server flips to "revealed" at once; the 3-2-1 is only a visual build-up on the client.
// Joining a room that is already revealed shows the cards immediately, with no countdown.
// Calm mode keeps the countdown: it is the moment everyone waits for, and skipping it would show the votes early.
export function useRevealSequence(phase: Phase, round: number) {
  const [countdown, setCountdown] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(phase === PHASE.revealed)
  const previous = useRef({ phase, round })

  useEffect(() => {
    const before = previous.current
    previous.current = { phase, round }

    if (phase === PHASE.voting) {
      setRevealed(false)
      setCountdown(null)
      return
    }
    if (!revealStartsCountdown(before, { phase, round })) return

    let step = COUNTDOWN_START
    setCountdown(step)
    const timer = setInterval(() => {
      step -= 1
      if (step > 0) {
        setCountdown(step)
        return
      }
      clearInterval(timer)
      setCountdown(null)
      setRevealed(true)
    }, COUNTDOWN_STEP_MS)
    return () => clearInterval(timer)
  }, [phase, round])

  return { countdown, revealed }
}
