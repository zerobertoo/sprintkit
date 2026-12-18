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

// A table that is alone or just forming gets a few motes, the busy moods a few more, and a revealed one none.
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
