const STAGGER_PER_SEAT_SECONDS = 0.08
const MAX_STAGGER_SECONDS = 0.6

// Underdamped on purpose: the card overshoots and settles, like a small bounce.
export const REVEAL_FLIP_SPRING = {
  type: 'spring',
  stiffness: 170,
  damping: 12,
  mass: 0.9,
} as const

export function revealStaggerSeconds(index: number, seatCount: number): number {
  const stepSeconds = Math.min(
    STAGGER_PER_SEAT_SECONDS,
    MAX_STAGGER_SECONDS / Math.max(seatCount - 1, 1),
  )
  return index * stepSeconds
}
