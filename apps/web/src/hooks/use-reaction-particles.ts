import type { ReactionSentEvent } from '@sprintkit/shared'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  type Confetti,
  createConfettiCanvas,
  createConfettiInstance,
  readColorTokens,
} from '../lib/effects/confetti-canvas.ts'
import { createFrameBudget } from '../lib/effects/frame-budget.ts'
import {
  createBurstLimiter,
  PARTICLE_SHAPE,
  type ParticleShape,
  REACTION_PARTICLE_SPECS,
} from '../lib/effects/reaction-particles.ts'
import { EFFECT_KIND, useEffectsStore } from '../stores/effects-store.ts'

export const REACTION_ANCHOR_ATTRIBUTE = 'data-reaction-anchor'
const BURST_LIFETIME_MS = 1600
const SAMPLE_WINDOW_MS = 1000
const HEART_PATH =
  'M167 72c19,-38 37,-56 75,-56 42,0 76,33 76,75 0,76 -76,151 -151,227 -76,-76 -151,-151 -151,-227 0,-42 33,-75 75,-75 38,0 57,18 76,56z'

type ConfettiModule = typeof import('canvas-confetti')

interface Particles {
  library: ConfettiModule
  shapes: Record<ParticleShape, unknown>
  // Created with the first burst, so a room that never reacts never gets a full-screen canvas.
  canvas?: HTMLCanvasElement
  confetti?: Confetti
}

function anchorCenterOf(participantId: string): { x: number; y: number } | null {
  const anchor = document.querySelector(
    `[${REACTION_ANCHOR_ATTRIBUTE}="${CSS.escape(participantId)}"]`,
  )
  if (!anchor) return null
  const rect = anchor.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return null
  const x = (rect.left + rect.width / 2) / window.innerWidth
  const y = (rect.top + rect.height / 2) / window.innerHeight
  // A seat scrolled out of view cannot show the burst, so the bubble takes over.
  if (x < 0 || x > 1 || y < 0 || y > 1) return null
  return { x, y }
}

/**
 * Releases a kind-specific burst from the reacting seat. Returns a function that reports whether it took
 * the reaction; when it did not (off, still loading, no seat on screen, rate limit), the caller shows the bubble.
 */
export function useReactionParticles(active: boolean): (event: ReactionSentEvent) => boolean {
  const particles = useRef<Particles | null>(null)
  const limiter = useMemo(() => createBurstLimiter(), [])
  const timers = useRef<number[]>([])

  useEffect(() => {
    if (!active) return
    let cancelled = false
    void import('canvas-confetti')
      .then(({ default: confetti }) => {
        if (cancelled) return
        particles.current = {
          library: confetti,
          shapes: {
            [PARTICLE_SHAPE.heart]: confetti.shapeFromPath({ path: HEART_PATH }),
            [PARTICLE_SHAPE.star]: PARTICLE_SHAPE.star,
            [PARTICLE_SHAPE.circle]: PARTICLE_SHAPE.circle,
            [PARTICLE_SHAPE.square]: PARTICLE_SHAPE.square,
          },
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
      const current = particles.current
      particles.current = null
      for (const timer of timers.current) clearTimeout(timer)
      timers.current = []
      limiter.releaseAll()
      current?.confetti?.reset()
      current?.canvas?.remove()
    }
  }, [active, limiter])

  return useCallback(
    (event) => {
      const current = particles.current
      if (!active || !current) return false
      const origin = anchorCenterOf(event.participantId)
      if (!origin) return false
      const spec = REACTION_PARTICLE_SPECS[event.kind]
      if (!limiter.tryStart(performance.now(), spec.count)) return false

      if (!current.canvas || !current.confetti) {
        current.canvas = createConfettiCanvas()
        current.confetti = createConfettiInstance(current.library, current.canvas)
      }
      void current.confetti({
        particleCount: spec.count,
        spread: spec.spread,
        startVelocity: 18,
        gravity: 0.7,
        ticks: 70,
        scalar: 0.9,
        origin,
        shapes: [current.shapes[spec.shape] as never],
        colors: readColorTokens(spec.colorTokens),
      })
      const timer = window.setTimeout(() => {
        limiter.finish(spec.count)
        timers.current = timers.current.filter((pending) => pending !== timer)
      }, BURST_LIFETIME_MS)
      timers.current.push(timer)
      sampleFrames()
      return true
    },
    [active, limiter],
  )
}

// A burst is the only moment this effect costs frames, so the budget is read from the second after one.
function sampleFrames(): void {
  const budget = createFrameBudget({ windowSize: 30 })
  let last = performance.now()
  const start = last
  function onFrame(now: number) {
    if (budget.record(now - last)) {
      useEffectsStore.getState().trip(EFFECT_KIND.particles)
      return
    }
    last = now
    if (now - start < SAMPLE_WINDOW_MS) requestAnimationFrame(onFrame)
  }
  requestAnimationFrame(onFrame)
}
