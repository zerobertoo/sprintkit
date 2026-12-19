import { ROUND_EASTER_EGG, type RoundEasterEgg } from '@sprintkit/shared'
import { useEffect, useRef } from 'react'
import { easterEggDelayMs, UNANIMOUS_CARD_LANDING_MS } from '../lib/easter-egg-timing.ts'
import {
  type Confetti,
  createConfettiCanvas,
  createConfettiInstance,
  readColorTokens,
} from '../lib/effects/confetti-canvas.ts'
import { confettiParticleCount, isSoftwareRendering } from '../lib/effects/render-capability.ts'

const CONSENSUS_DELAY_MS = 650
const CONFETTI_CLEANUP_MS = 6000

interface RunningConfetti {
  canvas: HTMLCanvasElement
  instance: Confetti
  timers: number[]
}

function fireConsensus(confetti: Confetti): void {
  void confetti({
    particleCount: confettiParticleCount(90, isSoftwareRendering()),
    spread: 75,
    origin: { x: 0.43, y: 0.47 },
    colors: readColorTokens(),
  })
}

function fireUnanimous(confetti: Confetti): void {
  void confetti({
    particleCount: confettiParticleCount(70, isSoftwareRendering()),
    spread: 70,
    origin: { x: 0.5, y: 0.5 },
    colors: readColorTokens(),
  })
}

interface ConfettiPlan {
  delayMs: number
  fire: (confetti: Confetti) => void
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
  const running = useRef<RunningConfetti | null>(null)

  useEffect(() => {
    if (!active || reducedMotion || lastFiredRound.current === round) return
    const plan = confettiPlanOf(easterEgg, consensus, seatCount)
    if (!plan) return

    let cancelled = false
    const startTimer = window.setTimeout(() => {
      void import('canvas-confetti').then(({ default: confetti }) => {
        if (cancelled) return
        lastFiredRound.current = round
        const canvas = createConfettiCanvas()
        const instance = createConfettiInstance(confetti, canvas)
        const timers: number[] = [window.setTimeout(() => canvas.remove(), CONFETTI_CLEANUP_MS)]
        running.current = { canvas, instance, timers }
        plan.fire(instance)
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
      const current = running.current
      if (!current) return
      for (const timer of current.timers) clearTimeout(timer)
      current.instance.reset()
      current.canvas.remove()
      running.current = null
    },
    [round],
  )
}
