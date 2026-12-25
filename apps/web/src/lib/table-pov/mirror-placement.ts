import { povFov, povPose, TABLE_HEIGHT } from './camera.ts'
import { HAND_CARD_ASPECT, handLayout } from './hand-layout.ts'
import { povSeats, TABLE_CARD_WIDTH, tableSizeFor } from './seating.ts'
import { layoutTags, TAG_SIZE } from './tag-layout.ts'
import { viewerDrinkSpot } from './viewer-drink-spot.ts'

/** Outer size of the frame at scale 1, in world units. */
export const MIRROR_SIZE = { width: 0.36, height: 0.432 } as const

const HEIGHT_PX = { min: 70, max: 220, stageShare: 0.2 } as const
// Tried in this order: full size first, on the left of the hand, standing as low as it can.
const SIZE_SHARES = [1, 0.85, 0.7, 0.6, 0.55]
const ACROSS_SHARES = [
  0.24, 0.2, 0.28, 0.16, 0.32, 0.12, 0.36, 0.08, 0.4, 0.44, 0.48, 0.52, 0.56, 0.62, 0.68,
]
const RISE_SHARES = [0, 0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42]
const EDGE_PX = 8
// The viewer chip rests on the hand's clearance; a lifted card rises above the hand.
const CHIP = { right: 248, height: 48 } as const
// The facilitator's panel, on the other side; kept clear even for those who do not see it.
const PANEL = { fromRight: 248, height: 180 } as const
const DRINK = { halfWidth: 0.09, height: 0.25 } as const
const LIFTED_CARD_PX = 28
const HEAD = { halfWidth: 0.2, bottom: 1.05, top: 1.5 } as const
// Where a colleague's name tag is anchored, just above the head.
const TAG_ANCHOR_HEIGHT = 1.6

type Point = [number, number, number]

interface Stage {
  width: number
  height: number
}

interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

function cameraFor(count: number, { width, height }: Stage) {
  const { position, pitch } = povPose(count)
  const halfTan = Math.tan((povFov(count, width / height) * Math.PI) / 360)
  const aspect = width / height

  return {
    /** The screen box of an upright rectangle standing across the view. */
    boxOf([x, , z]: Point, halfWidth: number, bottom: number, top: number): Box {
      const corners = [-halfWidth, halfWidth].flatMap((side) =>
        [bottom, top].map((y) => {
          const up = y - position[1]
          const back = z - position[2]
          const depth = up * Math.sin(pitch) - back * Math.cos(pitch)
          const rise = up * Math.cos(pitch) + back * Math.sin(pitch)
          return {
            x: (width / 2) * (1 + (x + side) / depth / (halfTan * aspect)),
            y: (height / 2) * (1 - rise / depth / halfTan),
          }
        }),
      )
      return {
        left: Math.min(...corners.map((corner) => corner.x)),
        right: Math.max(...corners.map((corner) => corner.x)),
        top: Math.min(...corners.map((corner) => corner.y)),
        bottom: Math.max(...corners.map((corner) => corner.y)),
      }
    },
    /** The mirror drawn with its foot on the felt at a screen point, about `heightPx` tall. */
    standAt(x: number, y: number, heightPx: number): { position: Point; scale: number } {
      const across = ((2 * x) / width - 1) * halfTan * aspect
      const up = (1 - (2 * y) / height) * halfTan
      const depth = (TABLE_HEIGHT - position[1]) / (up * Math.cos(pitch) + Math.sin(pitch))
      return {
        position: [
          depth * across,
          TABLE_HEIGHT,
          position[2] + depth * (up * Math.sin(pitch) - Math.cos(pitch)),
        ],
        scale: (heightPx * 2 * halfTan * depth) / (height * Math.cos(pitch) * MIRROR_SIZE.height),
      }
    },
  }
}

/**
 * Where the mirror stands. The hand and the viewer chip are sized in pixels and painted over the
 * canvas, and the table grows with the room, so spots are tried on screen until one is clear of
 * all of them, of every card on the felt and of every colleague's head.
 *
 * @param deckSize - cards in the hand, which may take a second row
 * @returns the middle of the mirror's foot and the scale to draw it at
 */
export function mirrorPlacement(
  count: number,
  stage: Stage,
  deckSize: number,
): { position: Point; scale: number } {
  const camera = cameraFor(count, stage)
  const hand = handLayout(deckSize, stage)
  const cardHeight = hand.cardWidthPx * HAND_CARD_ASPECT
  const handTop = Math.min(...hand.cards.map((card) => card.y)) - cardHeight / 2 - LIFTED_CARD_PX
  const chipBottom = stage.height - (cardHeight * 1.2 + LIFTED_CARD_PX)
  const chip = { left: 0, right: CHIP.right, top: chipBottom - CHIP.height, bottom: chipBottom }
  const panel = {
    left: stage.width - PANEL.fromRight,
    right: stage.width,
    top: chipBottom - PANEL.height,
    bottom: chipBottom,
  }
  const drink = camera.boxOf(
    viewerDrinkSpot(count, stage.width / stage.height),
    DRINK.halfWidth,
    TABLE_HEIGHT,
    TABLE_HEIGHT + DRINK.height,
  )
  const { rx, rz } = tableSizeFor(count)
  const taken = povSeats(count).flatMap((seat, index) => {
    const card = camera.boxOf(seat.card, TABLE_CARD_WIDTH / 2, TABLE_HEIGHT, TABLE_HEIGHT + 0.02)
    if (index === 0) return [card]
    return [card, camera.boxOf(seat.body, HEAD.halfWidth, HEAD.bottom, HEAD.top)]
  })

  // The tags lie over the canvas, and they must not move to make room for the mirror.
  const anchors = povSeats(count)
    .slice(1)
    .map(({ body }, index) => {
      const head = camera.boxOf(body, 0, TAG_ANCHOR_HEIGHT, TAG_ANCHOR_HEIGHT)
      return { id: String(index), x: head.left, y: head.top, behind: false }
    })
  const blocked = [chip, panel].map(({ left, right, top, bottom }) => ({
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  }))
  const tags = [...layoutTags(anchors, stage, TAG_SIZE, new Map(), blocked).values()]
    .filter(({ edge }) => !edge)
    .map(({ x, y }) => ({
      left: x,
      right: x + TAG_SIZE.width,
      top: y,
      bottom: y + TAG_SIZE.height,
    }))

  const isClear = ({ position, scale }: { position: Point; scale: number }, tagged: Box[]) => {
    const [x, , z] = position
    if (scale <= 0 || (x / rx) ** 2 + (z / rz) ** 2 >= 1) return false
    const mirror = camera.boxOf(
      position,
      (MIRROR_SIZE.width * scale) / 2,
      TABLE_HEIGHT,
      TABLE_HEIGHT + MIRROR_SIZE.height * scale,
    )
    if (mirror.left < EDGE_PX || mirror.bottom > handTop) return false
    return ![chip, panel, drink, ...taken, ...tagged].some((box) => overlaps(mirror, box))
  }

  const fullPx = Math.min(
    HEIGHT_PX.max,
    Math.max(HEIGHT_PX.min, stage.height * HEIGHT_PX.stageShare),
  )
  const feet = [
    ...RISE_SHARES.map((share) => handTop - EDGE_PX - share * stage.height),
    chip.top - EDGE_PX,
  ]
  // A short stage with a full table has tags everywhere; only then may one lie over the mirror.
  for (const tagged of [tags, []]) {
    for (const size of SIZE_SHARES) {
      for (const foot of feet) {
        for (const across of ACROSS_SHARES) {
          const spot = camera.standAt(stage.width * across, foot, fullPx * size)
          if (isClear(spot, tagged)) return spot
        }
      }
    }
  }
  return camera.standAt(
    stage.width * (ACROSS_SHARES[0] ?? 0.24),
    handTop - EDGE_PX,
    fullPx * (SIZE_SHARES.at(-1) ?? 0.6),
  )
}
