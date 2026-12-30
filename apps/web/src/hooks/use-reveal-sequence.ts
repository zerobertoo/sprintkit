import { hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'
import { useEffect, useState } from 'react'
import { remainingRevealMs, revealCountdownStep } from '../lib/reveal-countdown.ts'

const TICK_MS = 100
// Held until the votes arrive, so the table never falls back to the voting layout.
const LAST_STEP = 1

// The 3-2-1 follows the server: votes only arrive when it ends, so no setting can skip it.
export function useRevealSequence(view: PokerRoomView): {
  countdown: number | null
  revealed: boolean
} {
  const reveal = hasPhase(view, PHASE.revealing) ? view.reveal : null
  const endsAt = reveal?.endsAt
  const [remainingStep, setRemainingStep] = useState<number | null>(null)

  useEffect(() => {
    if (!reveal) {
      setRemainingStep(null)
      return
    }
    const arrivedAt = performance.now()
    const update = () =>
      setRemainingStep(
        revealCountdownStep(remainingRevealMs(reveal, arrivedAt, performance.now())) ?? LAST_STEP,
      )
    update()
    const timer = setInterval(update, TICK_MS)
    return () => clearInterval(timer)
    // Anchored on the end time alone: other broadcasts during the hold must not restart the clock.
  }, [endsAt])

  return {
    countdown: reveal
      ? (remainingStep ?? revealCountdownStep(reveal.endsAt - reveal.serverNow))
      : null,
    revealed: hasPhase(view, PHASE.revealed),
  }
}
