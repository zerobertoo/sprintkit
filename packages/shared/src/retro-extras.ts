export const RETRO_STICKER_KINDS = [
  'agree',
  'important',
  'love',
  'funny',
  'celebrate',
  'confused',
  'look',
] as const
export type RetroStickerKind = (typeof RETRO_STICKER_KINDS)[number]

export const RETRO_THROW_KINDS = ['paper-plane', 'paper-ball', 'tomato', 'confetti'] as const
export type RetroThrowKind = (typeof RETRO_THROW_KINDS)[number]

export const RETRO_THROW_COOLDOWN_MS = 2000
export const MAX_RETRO_THROWS_PER_PERSON_PER_MINUTE = 15
export const MAX_RETRO_THROWS_PER_ROOM_PER_MINUTE = 40
// The paper plane needs a direction, so a path that barely moves is refused.
export const MIN_RETRO_THROW_DISTANCE = 0.1

// Normalized to the board area, so every viewport sees the same path.
export interface RetroThrowPoint {
  x: number
  y: number
}

// Carries no participant id, socket id or token: an anonymous throw is not traceable.
export interface RetroThrownEvent {
  id: string
  kind: RetroThrowKind
  from: RetroThrowPoint
  to: RetroThrowPoint
  authorName: string | null
}

function isUnitCoordinate(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1
}

export function isValidRetroThrowPath(from: RetroThrowPoint, to: RetroThrowPoint): boolean {
  const coordinates = [from.x, from.y, to.x, to.y]
  if (!coordinates.every(isUnitCoordinate)) return false
  return Math.hypot(to.x - from.x, to.y - from.y) >= MIN_RETRO_THROW_DISTANCE
}
