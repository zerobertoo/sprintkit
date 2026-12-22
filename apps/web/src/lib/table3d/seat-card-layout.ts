import { CARD_UNITS } from './card-textures.ts'

const CARD_DEPTH_PER_WIDTH = CARD_UNITS.height / CARD_UNITS.width
// Just above the felt top (y = 0), so the card never flickers into it.
export const SEAT_CARD_REST_HEIGHT = 0.012
// The 2D extreme outline: 2px plus a 1px offset around the 39px seat card.
export const SEAT_CARD_OUTLINE_SHARE = 3 / 39

export function seatCardDepth(width: number): number {
  return width * CARD_DEPTH_PER_WIDTH
}
