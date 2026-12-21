import type { RetroThrowKind, RetroThrowPoint } from '@sprintkit/shared'
import { THROW_PROFILES } from '../throws/profiles.ts'
import { type Confetti, createConfettiCanvas, createConfettiInstance } from './confetti-canvas.ts'
import { confettiParticleCount, isSoftwareRendering } from './render-capability.ts'

type ConfettiLibrary = typeof import('canvas-confetti')
type BurstOptions = Parameters<Confetti>[0]

// Long enough for the slowest burst to finish falling before the canvas goes away.
export const BURST_IDLE_MS = 5000

interface BurstLauncherDeps {
  load: () => Promise<{ default: ConfettiLibrary }>
  createCanvas: () => HTMLCanvasElement
  createInstance: (library: ConfettiLibrary, canvas: HTMLCanvasElement) => Confetti
}

/**
 * Bursts share one canvas and one instance, so a landing never pays for creating them. The canvas
 * goes away once it has been idle, and a later burst makes a new one.
 */
export function createBurstLauncher({ load, createCanvas, createInstance }: BurstLauncherDeps) {
  let loading: Promise<ConfettiLibrary> | null = null
  let library: ConfettiLibrary | null = null
  let active: {
    canvas: HTMLCanvasElement
    instance: Confetti
    idleTimer: ReturnType<typeof setTimeout> | undefined
  } | null = null

  function preload(): Promise<void> {
    loading ??= load().then((module) => {
      library = module.default
      return module.default
    })
    return loading.then(() => undefined)
  }

  function release() {
    if (!active) return
    active.instance.reset()
    active.canvas.remove()
    active = null
  }

  function burst(loaded: ConfettiLibrary, options: BurstOptions) {
    if (!active) {
      const canvas = createCanvas()
      active = { canvas, instance: createInstance(loaded, canvas), idleTimer: undefined }
    }
    clearTimeout(active.idleTimer)
    active.idleTimer = setTimeout(release, BURST_IDLE_MS)
    void active.instance(options)
  }

  function fire(options: BurstOptions): void {
    if (library) {
      burst(library, options)
      return
    }
    void preload().then(() => {
      if (library) burst(library, options)
    })
  }

  return { preload, fire }
}

const launcher = createBurstLauncher({
  load: () => import('canvas-confetti'),
  createCanvas: createConfettiCanvas,
  createInstance: createConfettiInstance,
})

function readColors(tokens: readonly string[]): string[] {
  const styles = getComputedStyle(document.documentElement)
  return tokens.map((token) => styles.getPropertyValue(token).trim()).filter(Boolean)
}

/** Loads the library ahead of the first landing. */
export function preloadThrowConfetti(): void {
  void launcher.preload()
}

export function fireThrowBurst(kind: RetroThrowKind, origin: RetroThrowPoint): void {
  const shape = THROW_PROFILES[kind].burst
  if (!shape) return
  launcher.fire({
    particleCount: confettiParticleCount(shape.particleCount, isSoftwareRendering()),
    spread: shape.spread,
    startVelocity: shape.startVelocity,
    scalar: shape.scalar,
    origin,
    colors: readColors(shape.colorTokens),
    disableForReducedMotion: true,
  })
}
