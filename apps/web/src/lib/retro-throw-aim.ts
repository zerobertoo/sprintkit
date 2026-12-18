import { isValidRetroThrowPath, type RetroThrowKind, type RetroThrowPoint } from '@sprintkit/shared'

import { THROW_PROFILES } from './retro-throw-profiles.ts'

export const AIM_STEP = 0.05

const ARROW_STEPS: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: -AIM_STEP, y: 0 },
  ArrowRight: { x: AIM_STEP, y: 0 },
  ArrowUp: { x: 0, y: -AIM_STEP },
  ArrowDown: { x: 0, y: AIM_STEP },
}

const clampToUnit = (value: number) => Math.min(1, Math.max(0, value))

export function moveAim(aim: RetroThrowPoint, key: string): RetroThrowPoint {
  const step = ARROW_STEPS[key]
  if (!step) return aim
  return { x: clampToUnit(aim.x + step.x), y: clampToUnit(aim.y + step.y) }
}

// A tap or a key press has no drag, so it gets a default origin: the plane flies in from the nearer side edge, the rest from the bottom.
export function resolveThrowPath(
  kind: RetroThrowKind,
  dragStart: RetroThrowPoint,
  dragEnd: RetroThrowPoint,
): { from: RetroThrowPoint; to: RetroThrowPoint } | null {
  const dragged = isValidRetroThrowPath(dragStart, dragEnd)
  const from = dragged ? dragStart : defaultOrigin(kind, dragEnd)
  return isValidRetroThrowPath(from, dragEnd) ? { from, to: dragEnd } : null
}

// The plane enters from a side edge, higher up than where it is aimed, so a tap never gives a flat horizontal line.
const PLANE_ENTRY_RISE = 0.25

function defaultOrigin(kind: RetroThrowKind, aim: RetroThrowPoint): RetroThrowPoint {
  if (THROW_PROFILES[kind].entersFromSide) {
    return { x: aim.x < 0.1 ? 1 : 0, y: Math.max(0, aim.y - PLANE_ENTRY_RISE) }
  }
  return { x: 0.5, y: 1 }
}
