export const MAX_AMBIENT_SEATS = 12
export const AMBIENT_CYCLE_SECONDS = 4

interface AmbientInput {
  calm: boolean
  seatCount: number
  tabVisible: boolean
}

export function isAmbientActive({ calm, seatCount, tabVisible }: AmbientInput): boolean {
  return !calm && seatCount <= MAX_AMBIENT_SEATS && tabVisible
}

/** Spreads the breathing phase evenly, so the seats never inhale together. */
export function breathingDelayFor(index: number, seatCount: number): number {
  if (seatCount <= 0) return 0
  return ((index % seatCount) / seatCount) * AMBIENT_CYCLE_SECONDS
}
