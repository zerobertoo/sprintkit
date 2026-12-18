import { hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'
import { useEffect, useState } from 'react'
import { revealCountdownStep } from '../lib/reveal-countdown.ts'

const TICK_MS = 100

/**
 * The 3-2-1 follows the server: votes only arrive when it ends, so no setting can skip it.
 * Joining a round that is already revealed shows the cards at once; joining during the countdown shows what is left of it.
 */
export function useRevealSequence(view: PokerRoomView): {
  countdown: number | null
  revealed: boolean
} {
  const reveal = hasPhase(view, PHASE.revealing) ? view.reveal : null
  const [countdown, setCountdown] = useState<number | null>(null)

  useEffect(() => {
    if (!reveal) {
      setCountdown(null)
      return
    }
    const endsAtOnThisClock = performance.now() + (reveal.endsAt - reveal.serverNow)
    const update = () => setCountdown(revealCountdownStep(endsAtOnThisClock - performance.now()))
    update()
    const timer = setInterval(update, TICK_MS)
    return () => clearInterval(timer)
  }, [reveal])

  return { countdown, revealed: hasPhase(view, PHASE.revealed) }
}
