import { ROUND_EASTER_EGG, type RoundEasterEgg } from '@sprintkit/shared'
import type { Effect } from 'party-js'
import { useEffect, useRef } from 'react'
import { easterEggDelayMs, UNANIMOUS_CARD_LANDING_MS } from '../lib/easter-egg-timing.ts'
import { confettiLauncher, readCssColors } from '../lib/effects/confetti-burst.ts'

const CONSENSUS_DELAY_MS = 650
const ROUND_CONFETTI_TOKENS = ['--primary', '--ochre', '--avatar-mint', '--avatar-peach']
const ROUND_BURST_VELOCITY = 45

function fireRoundBurst(particleCount: number, spread: number, origin: { x: number; y: number }) {
  return confettiLauncher.fire({
    particleCount,
    spread,
    startVelocity: ROUND_BURST_VELOCITY,
    scalar: 1,
    origin,
    colors: readCssColors(ROUND_CONFETTI_TOKENS),
  })
}

function fireConsensus(): Promise<Effect> {
  return fireRoundBurst(90, 75, { x: 0.43, y: 0.47 })
}

function fireUnanimous(): Promise<Effect> {
  return fireRoundBurst(70, 70, { x: 0.5, y: 0.5 })
}

interface ConfettiPlan {
  delayMs: number
  fire: () => Promise<Effect>
}

function confettiPlanOf(
  easterEgg: RoundEasterEgg | null,
  consensus: boolean,
  seatCount: number,
): ConfettiPlan | null {
  if (easterEgg === ROUND_EASTER_EGG.unanimous) {
    return { delayMs: easterEggDelayMs(seatCount) + UNANIMOUS_CARD_LANDING_MS, fire: fireUnanimous }
  }
  if (easterEgg) return null
  return consensus ? { delayMs: CONSENSUS_DELAY_MS, fire: fireConsensus } : null
}

export function useRoundConfetti(
  easterEgg: RoundEasterEgg | null,
  consensus: boolean,
  round: number,
  active: boolean,
  reducedMotion: boolean,
  seatCount: number,
): void {
  // A late joiner or a vote change after the reveal must not fire the same round twice.
  const lastFiredRound = useRef<number | null>(null)
  const running = useRef<Effect | null>(null)

  useEffect(() => {
    if (!active || reducedMotion || lastFiredRound.current === round) return
    const plan = confettiPlanOf(easterEgg, consensus, seatCount)
    if (!plan) return

    let cancelled = false
    const startTimer = window.setTimeout(() => {
      void confettiLauncher.preload().then(() => {
        if (cancelled) return
        lastFiredRound.current = round
        void plan.fire().then((effect) => {
          running.current = effect
        })
      })
    }, plan.delayMs)

    // Only a burst that has not started yet is cancelled here; one already in the air plays out.
    return () => {
      cancelled = true
      clearTimeout(startTimer)
    }
  }, [easterEgg, consensus, round, active, reducedMotion, seatCount])

  // Tears the burst down when the round ends or the screen unmounts, not on every recomputation.
  useEffect(
    () => () => {
      running.current?.stop()
      running.current = null
    },
    [round],
  )
}
