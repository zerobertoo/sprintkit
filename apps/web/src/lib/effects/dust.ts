import { TABLE_MOOD, type TableMood } from '../table-mood.ts'

export interface DustMote {
  // Position and size are fractions of the canvas, so a resize needs no recomputation.
  x: number
  y: number
  size: number
  speedX: number
  speedY: number
  alpha: number
}

export const DUST_COUNT_BY_MOOD: Record<TableMood, number> = {
  [TABLE_MOOD.alone]: 8,
  [TABLE_MOOD.gathering]: 14,
  [TABLE_MOOD.voting]: 14,
  [TABLE_MOOD.waiting]: 12,
  [TABLE_MOOD.allVoted]: 16,
  [TABLE_MOOD.revealed]: 0,
}

// Longer gaps (a hidden tab) are treated as one short frame, so nothing leaps when the tab returns.
const MAX_STEP_SECONDS = 0.1

export function createDust(count: number, random: () => number): DustMote[] {
  return Array.from({ length: count }, () => ({
    x: random(),
    y: random(),
    size: 0.6 + random() * 1.4,
    speedX: (random() - 0.5) * 0.012,
    speedY: -0.004 - random() * 0.01,
    alpha: 0.12 + random() * 0.22,
  }))
}

function wrap(value: number): number {
  return ((value % 1) + 1) % 1
}

export function stepDust(motes: readonly DustMote[], deltaSeconds: number): DustMote[] {
  const step = Math.min(deltaSeconds, MAX_STEP_SECONDS)
  return motes.map((mote) => ({
    ...mote,
    x: wrap(mote.x + mote.speedX * step),
    y: wrap(mote.y + mote.speedY * step),
  }))
}

export function resizeDust(
  motes: readonly DustMote[],
  count: number,
  random: () => number,
): DustMote[] {
  if (count <= motes.length) return motes.slice(0, count)
  return [...motes, ...createDust(count - motes.length, random)]
}

export interface PuffMote extends DustMote {
  // 1 when the puff starts, 0 when it is gone.
  life: number
}

const PUFF_SECONDS = 0.7

/** A short burst from the middle of the felt, for the moment a final value is stamped. */
export function createPuff(count: number, random: () => number): PuffMote[] {
  return Array.from({ length: count }, () => {
    const angle = random() * Math.PI * 2
    const speed = 0.12 + random() * 0.18
    return {
      x: 0.3 + random() * 0.4,
      y: 0.4 + random() * 0.3,
      size: 1 + random() * 2,
      speedX: Math.cos(angle) * speed,
      speedY: Math.sin(angle) * speed * 0.6,
      alpha: 0.35 + random() * 0.25,
      life: 1,
    }
  })
}

// Life is not clamped like the motion: a hidden tab ends the puff instead of replaying it later.
export function stepPuff(motes: readonly PuffMote[], deltaSeconds: number): PuffMote[] {
  const step = Math.min(deltaSeconds, MAX_STEP_SECONDS)
  return motes.flatMap((mote) => {
    const life = mote.life - deltaSeconds / PUFF_SECONDS
    if (life <= 0) return []
    return [{ ...mote, x: mote.x + mote.speedX * step, y: mote.y + mote.speedY * step, life }]
  })
}
