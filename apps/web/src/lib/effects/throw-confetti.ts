import type { RetroThrowKind, RetroThrowPoint } from '@sprintkit/shared'
import { THROW_PROFILES } from '../throws/profiles.ts'
import { confettiLauncher, readCssColors } from './confetti-burst.ts'

/** Loads the library ahead of the first landing. */
export function preloadThrowConfetti(): void {
  void confettiLauncher.preload()
}

export function fireThrowBurst(kind: RetroThrowKind, origin: RetroThrowPoint): void {
  const shape = THROW_PROFILES[kind].burst
  if (!shape) return
  void confettiLauncher.fire({
    particleCount: shape.particleCount,
    spread: shape.spread,
    startVelocity: shape.startVelocity,
    scalar: shape.scalar,
    origin,
    colors: readCssColors(shape.colorTokens),
    skipUnderReducedMotion: true,
  })
}
