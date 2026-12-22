const MIN_VISIBLE_PX = 44
const CARD_WIDTH = { min: 60, max: 96, stageShare: 0.05 } as const
export const HAND_CARD_ASPECT = 1.45
// Kept free on each side for the controls in the corners of the stage.
const SIDE_RESERVE_PX = 70
// Neighbouring cards overlap once the fan is this tight, as a share of the card width.
const STEP_SHARE = 0.82
const ARC_DROP_SHARE = 0.12
const ARC_TILT = 0.18
const UPPER_ROW_OFFSET_SHARE = 0.75

interface Stage {
  width: number
  height: number
}

export interface HandCardSpot {
  // Centre of the card, in stage pixels.
  x: number
  y: number
  // Radians, clockwise on screen.
  rotation: number
  // The part not covered by the next card.
  visibleWidthPx: number
}

export interface HandLayout {
  rows: 1 | 2
  cardWidthPx: number
  cards: HandCardSpot[]
}

/** Where each card of the viewer's hand sits, fanned along the bottom of the stage. */
export function handLayout(cardCount: number, stage: Stage): HandLayout {
  const cardWidthPx = Math.min(
    CARD_WIDTH.max,
    Math.max(CARD_WIDTH.min, stage.width * CARD_WIDTH.stageShare),
  )
  const cardHeight = cardWidthPx * HAND_CARD_ASPECT
  const available = stage.width - 2 * SIDE_RESERVE_PX
  const stepFor = (count: number) =>
    Math.min(cardWidthPx * STEP_SHARE, (available - cardWidthPx) / Math.max(1, count - 1))
  const rows = stepFor(cardCount) < MIN_VISIBLE_PX ? 2 : 1
  const perRow = Math.ceil(cardCount / rows)
  const step = stepFor(perRow)
  const bottom = stage.height - cardHeight * 0.55

  const cards = Array.from({ length: cardCount }, (_unused, index) => {
    const row = Math.floor(index / perRow)
    const inRow = Math.min(perRow, cardCount - row * perRow)
    const column = index - row * perRow
    // -1 at the left end of the row, 1 at the right end.
    const side = inRow > 1 ? (column / (inRow - 1)) * 2 - 1 : 0
    return {
      x: stage.width / 2 + (column - (inRow - 1) / 2) * step,
      y:
        bottom -
        (rows - 1 - row) * cardHeight * UPPER_ROW_OFFSET_SHARE +
        side * side * cardHeight * ARC_DROP_SHARE,
      rotation: side * ARC_TILT,
      visibleWidthPx: column === inRow - 1 ? cardWidthPx : step,
    }
  })
  return { rows, cardWidthPx, cards }
}

/** The point that a camera looking through the stage draws at (x, y), at a distance in front of it. */
export function stagePointToCameraSpace(
  x: number,
  y: number,
  stage: Stage,
  verticalFovDegrees: number,
  distance: number,
): [number, number, number] {
  const unitsPerPixel =
    (2 * distance * Math.tan((verticalFovDegrees * Math.PI) / 360)) / stage.height
  return [(x - stage.width / 2) * unitsPerPixel, (stage.height / 2 - y) * unitsPerPixel, -distance]
}
