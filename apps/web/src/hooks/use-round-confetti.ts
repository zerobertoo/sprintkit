import { ROUND_EASTER_EGG, type RoundEasterEgg } from '@sprintkit/shared'
import { useEffect, useRef } from 'react'
import { EASTER_EGG_DELAY_MS, UNANIMOUS_CARD_LANDING_MS } from '../lib/easter-egg-timing.ts'

const CONFETTI_TOKENS = ['--primary', '--olive', '--avatar-mint', '--avatar-peach']
const CONSENSUS_DELAY_MS = 650
const UNANIMOUS_DELAY_MS = EASTER_EGG_DELAY_MS + UNANIMOUS_CARD_LANDING_MS
const UNANIMOUS_BURST_GAP_MS = 350
const UNANIMOUS_BURST_COUNT = 4
const CONFETTI_Z_INDEX = 60
const CONFETTI_CLEANUP_MS = 6000

type Confetti = ReturnType<typeof import('canvas-confetti')['create']>

interface RunningConfetti {
  canvas: HTMLCanvasElement
  instance: Confetti
  timers: number[]
}

function readConfettiColors(): string[] {
  const styles = getComputedStyle(document.documentElement)
  return CONFETTI_TOKENS.map((token) => styles.getPropertyValue(token).trim())
}

// The server's CSP is `script-src 'self'`, which blocks the blob worker the library's default
// instance starts, leaving an empty canvas. Our own instance draws on the main thread instead.
function createConfettiCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: String(CONFETTI_Z_INDEX),
  })
  document.body.append(canvas)
  return canvas
}

function fireConsensus(confetti: Confetti): void {
  void confetti({
    particleCount: 90,
    spread: 75,
    origin: { x: 0.43, y: 0.47 },
    colors: readConfettiColors(),
  })
}

function fireUnanimous(confetti: Confetti, timers: number[]): void {
  const colors = readConfettiColors()
  for (let burst = 0; burst < UNANIMOUS_BURST_COUNT; burst += 1) {
    timers.push(
      window.setTimeout(() => {
        void confetti({
          particleCount: 140,
          spread: 360,
          startVelocity: 48,
          origin: { x: 0.5, y: 0.45 },
          colors,
        })
        for (const side of [0, 1]) {
          void confetti({
            particleCount: 60,
            angle: side === 0 ? 60 : 120,
            spread: 60,
            startVelocity: 60,
            origin: { x: side, y: 0.8 },
            colors,
          })
        }
      }, burst * UNANIMOUS_BURST_GAP_MS),
    )
  }
}

interface ConfettiPlan {
  delayMs: number
  fire: (confetti: Confetti, timers: number[]) => void
}

const CONSENSUS_PLAN: ConfettiPlan = {
  delayMs: CONSENSUS_DELAY_MS,
  fire: (confetti) => fireConsensus(confetti),
}

// Nobody knows celebrates nothing, so it has no plan at all.
const EASTER_EGG_CONFETTI_PLANS: Record<RoundEasterEgg, ConfettiPlan | null> = {
  [ROUND_EASTER_EGG.unanimous]: { delayMs: UNANIMOUS_DELAY_MS, fire: fireUnanimous },
  [ROUND_EASTER_EGG.nobodyKnows]: null,
}

function confettiPlanOf(easterEgg: RoundEasterEgg | null, consensus: boolean): ConfettiPlan | null {
  if (easterEgg) return EASTER_EGG_CONFETTI_PLANS[easterEgg]
  return consensus ? CONSENSUS_PLAN : null
}

export function useRoundConfetti(
  easterEgg: RoundEasterEgg | null,
  consensus: boolean,
  round: number,
  active: boolean,
  reducedMotion: boolean,
): void {
  // A late joiner or a vote change after the reveal must not fire the same round twice.
  const lastFiredRound = useRef<number | null>(null)
  const running = useRef<RunningConfetti | null>(null)

  useEffect(() => {
    if (!active || reducedMotion || lastFiredRound.current === round) return
    const plan = confettiPlanOf(easterEgg, consensus)
    if (!plan) return

    let cancelled = false
    const startTimer = window.setTimeout(() => {
      void import('canvas-confetti').then(({ default: confetti }) => {
        if (cancelled) return
        lastFiredRound.current = round
        const canvas = createConfettiCanvas()
        const instance = confetti.create(canvas, {
          resize: true,
          useWorker: false,
          disableForReducedMotion: true,
        })
        const timers: number[] = [window.setTimeout(() => canvas.remove(), CONFETTI_CLEANUP_MS)]
        running.current = { canvas, instance, timers }
        plan.fire(instance, timers)
      })
    }, plan.delayMs)

    // Only a burst that has not started yet is cancelled here; one already in the air plays out.
    return () => {
      cancelled = true
      clearTimeout(startTimer)
    }
  }, [easterEgg, consensus, round, active, reducedMotion])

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
