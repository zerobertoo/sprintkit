import type { RoundEasterEgg } from '@sprintkit/shared'
import { useEffect, useRef } from 'react'

const CONFETTI_TOKENS = ['--primary', '--olive', '--avatar-mint', '--avatar-peach']
const UNANIMOUS_BURST_DELAY_MS = 250
const UNANIMOUS_BURST_COUNT = 3

type ConfettiModule = typeof import('canvas-confetti')

function readConfettiColors(): string[] {
  const styles = getComputedStyle(document.documentElement)
  return CONFETTI_TOKENS.map((token) => styles.getPropertyValue(token).trim())
}

function fireConsensus(confetti: ConfettiModule): void {
  void confetti({
    particleCount: 90,
    spread: 75,
    origin: { x: 0.43, y: 0.47 },
    colors: readConfettiColors(),
    disableForReducedMotion: true,
  })
}

// Cannons from both sides, a few times in a row.
function fireUnanimous(confetti: ConfettiModule, timers: number[]): void {
  const colors = readConfettiColors()
  for (let burst = 0; burst < UNANIMOUS_BURST_COUNT; burst += 1) {
    timers.push(
      window.setTimeout(() => {
        for (const side of [0, 1]) {
          void confetti({
            particleCount: 70,
            angle: side === 0 ? 60 : 120,
            spread: 60,
            origin: { x: side, y: 0.75 },
            startVelocity: 55,
            colors,
            disableForReducedMotion: true,
          })
        }
      }, burst * UNANIMOUS_BURST_DELAY_MS),
    )
  }
}

// Question marks drifting down from the top.
function fireNobodyKnows(confetti: ConfettiModule): void {
  let questionMark: ReturnType<ConfettiModule['shapeFromText']>
  try {
    questionMark = confetti.shapeFromText({ text: '?', scalar: 3 })
  } catch {
    fireConsensus(confetti)
    return
  }
  void confetti({
    particleCount: 28,
    spread: 120,
    origin: { x: 0.5, y: -0.1 },
    gravity: 0.6,
    ticks: 280,
    scalar: 3,
    shapes: [questionMark],
    flat: true,
    disableForReducedMotion: true,
  })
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

  useEffect(() => {
    if (!active || reducedMotion || lastFiredRound.current === round) return
    if (easterEgg === null && !consensus) return

    let cancelled = false
    const burstTimers: number[] = []
    const timer = setTimeout(() => {
      void import('canvas-confetti').then(({ default: confetti }) => {
        if (cancelled) return
        lastFiredRound.current = round
        if (easterEgg === 'nobody-knows') fireNobodyKnows(confetti)
        else if (easterEgg === 'unanimous') fireUnanimous(confetti, burstTimers)
        else fireConsensus(confetti)
      })
    }, 650)

    return () => {
      cancelled = true
      clearTimeout(timer)
      for (const burstTimer of burstTimers) clearTimeout(burstTimer)
    }
  }, [easterEgg, consensus, round, active, reducedMotion])
}
