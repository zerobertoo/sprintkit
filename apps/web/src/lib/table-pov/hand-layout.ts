const MIN_VISIBLE_PX = 44
export const OFF_STAGE = 'translate(-200vw, 0)'
const CARD_WIDTH = { min: 60, max: 96, stageShare: 0.05 } as const
export const HAND_CARD_ASPECT = 1.45
// Kept free on each side for the controls in the corners of the stage.
const SIDE_RESERVE_PX = 70
const STEP_SHARE = 0.82
const ARC_DROP_SHARE = 0.12
const ARC_TILT = 0.18
const UPPER_ROW_OFFSET_SHARE = 0.8
const LIFT_PX = { raised: 18, selected: 28 } as const
// With a row above, a higher lift would bury the card behind.
const TWO_ROW_LIFT_PX = { raised: 8, selected: 12 } as const
const LOWERED_SHARE = 0.5

interface Stage {
  width: number
  height: number
}

export interface HandCardSpot {
  // Centre of the card, not its corner.
  x: number
  y: number
  // Radians, clockwise on screen.
  rotation: number
  visibleWidthPx: number
}

export interface HandLayout {
  rows: 1 | 2
  cardWidthPx: number
  cards: HandCardSpot[]
}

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
    // -1 to 1 across a full row. A shorter row follows the same curve, so it stays evenly below.
    const side = perRow > 1 ? (column - (inRow - 1) / 2) / ((perRow - 1) / 2) : 0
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

/** Positive is up, unlike stage y. */
export function handLift({
  rows,
  cardWidthPx,
  chosen,
  raised,
  lowered,
}: {
  rows: HandLayout['rows']
  cardWidthPx: number
  chosen: boolean
  raised: boolean
  lowered: boolean
}): number {
  if (lowered) return -cardWidthPx * HAND_CARD_ASPECT * LOWERED_SHARE
  const lift = rows === 2 ? TWO_ROW_LIFT_PX : LIFT_PX
  return (chosen ? lift.selected : 0) + (raised ? lift.raised : 0)
}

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
