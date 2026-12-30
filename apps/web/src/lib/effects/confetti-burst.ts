import type { ConfettiOptions, Effect } from 'party-js'
import { confettiParticleCount, isSoftwareRendering } from './render-capability.ts'

type PartyLibrary = typeof import('party-js')

export interface BurstRequest {
  particleCount: number
  // Degrees, edge to edge.
  spread: number
  // Per animation frame, not per second.
  startVelocity: number
  scalar: number
  // Shares of the viewport, not pixels.
  origin: { x: number; y: number }
  colors: readonly string[]
  // The round reveal leaves this off: its caller already gates on reduced motion.
  skipUnderReducedMotion?: boolean
}

// Per-frame distances (about 60 a second) to pixels per second; tuned by eye.
export const PARTY_VELOCITY_PER_FRAME_UNIT = 45
const BASE_PIECE_SIZE_RANGE = { min: 6, max: 16 }

export function toPartyBurst(
  request: BurstRequest,
  viewport: { width: number; height: number },
  scroll: { x: number; y: number },
): { target: { x: number; y: number }; options: ConfettiOptions } {
  const { min, max } = BASE_PIECE_SIZE_RANGE
  return {
    target: {
      x: request.origin.x * viewport.width + scroll.x,
      y: request.origin.y * viewport.height + scroll.y,
    },
    options: {
      count: request.particleCount,
      spread: request.spread / 2,
      startVelocity: request.startVelocity * PARTY_VELOCITY_PER_FRAME_UNIT,
      size: ({ rng }) => (min + (max - min) * rng()) * request.scalar,
      colors: request.colors.length > 0 ? [...request.colors] : undefined,
      reducedMotion: request.skipUnderReducedMotion ? 'skip' : 'play',
    },
  }
}

export function readCssColors(tokens: readonly string[]): string[] {
  const styles = getComputedStyle(document.documentElement)
  return tokens.map((token) => styles.getPropertyValue(token).trim()).filter(Boolean)
}

interface BurstLauncherDeps {
  load: () => Promise<PartyLibrary>
}

// party.js draws on a canvas of its own and removes it once every burst is over.
export function createBurstLauncher({ load }: BurstLauncherDeps) {
  let loading: Promise<PartyLibrary> | null = null

  function preload(): Promise<PartyLibrary> {
    loading ??= load()
    return loading
  }

  async function fire(request: BurstRequest): Promise<Effect> {
    const party = await preload()
    const { target, options } = toPartyBurst(
      {
        ...request,
        particleCount: confettiParticleCount(request.particleCount, isSoftwareRendering()),
      },
      { width: window.innerWidth, height: window.innerHeight },
      { x: window.scrollX, y: window.scrollY },
    )
    return party.confetti(target, options)
  }

  return { preload, fire }
}

export const confettiLauncher = createBurstLauncher({ load: () => import('party-js') })
