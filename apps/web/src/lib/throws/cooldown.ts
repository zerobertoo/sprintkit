import { RETRO_THROW_COOLDOWN_MS } from '@sprintkit/shared'

export function throwCooldownRemainingMs(lastThrowAt: number | null, now: number): number {
  if (lastThrowAt === null) return 0
  const elapsed = now - lastThrowAt
  // A clock that went backwards must not lock the control for long.
  if (elapsed < 0) return 0
  return Math.max(0, RETRO_THROW_COOLDOWN_MS - elapsed)
}
