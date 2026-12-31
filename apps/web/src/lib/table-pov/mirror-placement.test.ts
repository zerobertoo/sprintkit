import { describe, expect, it } from 'vitest'
import { povFov, povPose, TABLE_HEIGHT } from './camera.ts'
import { HAND_CARD_ASPECT, handLayout } from './hand-layout.ts'
import { MIRROR_SIZE, mirrorPlacement } from './mirror-placement.ts'
import { povSeats, RAIL_BEVEL, RAIL_CUSHION, tableSizeFor } from './seating.ts'
import { layoutTags, TAG_SIZE } from './tag-layout.ts'
import { viewerDrinkSpot } from './viewer-drink-spot.ts'

type Vector = [number, number, number]

const STAGES = [
  [768, 640],
  [800, 840],
  [1024, 700],
  [1280, 650],
  [1280, 836],
  [1872, 937],
  [2560, 1300],
  [768, 480],
  [800, 480],
  [1024, 480],
  [1024, 580],
  [1280, 480],
  [1536, 650],
  [1872, 520],
  [1920, 560],
  [1920, 600],
  [1920, 700],
  [1920, 800],
  [2560, 600],
  [2560, 1000],
  [900, 1100],
  [864, 1040],
  [800, 660],
] as const
const COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 18]
const DECKS = [6, 10, 16]

function screenBox(
  [x, , z]: Vector,
  halfWidth: number,
  [bottom, top]: [number, number],
  count: number,
  width: number,
  height: number,
) {
  const { position, pitch } = povPose(count)
  const halfTan = Math.tan((povFov(count, width / height) * Math.PI) / 360)
  const points = [-halfWidth, halfWidth].flatMap((side) =>
    [bottom, top].map((y) => {
      const up = y - position[1]
      const back = z - position[2]
      const depth = -(back * Math.cos(pitch) - up * Math.sin(pitch))
      const rise = up * Math.cos(pitch) + back * Math.sin(pitch)
      return {
        x: (width / 2) * (1 + (x + side - position[0]) / depth / (halfTan * (width / height))),
        y: (height / 2) * (1 - rise / depth / halfTan),
      }
    }),
  )
  return {
    left: Math.min(...points.map((point) => point.x)),
    right: Math.max(...points.map((point) => point.x)),
    top: Math.min(...points.map((point) => point.y)),
    bottom: Math.max(...points.map((point) => point.y)),
  }
}

type Box = ReturnType<typeof screenBox>

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

describe.each(STAGES)('the mirror on a %ix%i stage', (width, height) => {
  const cases = COUNTS.flatMap((count) => DECKS.map((deck) => [count, deck] as const))

  it.each(cases)('stays clear with %i people and %i cards', (count, deck) => {
    const { position, scale } = mirrorPlacement(count, { width, height }, deck)
    const mirror = screenBox(
      position,
      (MIRROR_SIZE.width * scale) / 2,
      [TABLE_HEIGHT, TABLE_HEIGHT + MIRROR_SIZE.height * scale],
      count,
      width,
      height,
    )
    const layout = handLayout(deck, { width, height })
    const cardHeight = layout.cardWidthPx * HAND_CARD_ASPECT
    const handTop = Math.min(...layout.cards.map((card) => card.y)) - cardHeight / 2 - 28
    // The viewer chip: 14rem wide, 1rem from the left, resting on the hand clearance.
    const chipBottom = height - (cardHeight * 1.2 + 28)
    const chip = { left: 16, right: 240, top: chipBottom - 48, bottom: chipBottom }

    expect(mirror.left).toBeGreaterThanOrEqual(8)
    expect(mirror.bottom).toBeLessThanOrEqual(handTop)
    expect(mirror.bottom - mirror.top).toBeGreaterThanOrEqual(40)
    expect(overlaps(mirror, chip)).toBe(false)
    // The facilitator's panel: 14rem wide, 1rem from the right, resting on the hand clearance.
    const panel = {
      left: width - 240,
      right: width - 16,
      top: chipBottom - 180,
      bottom: chipBottom,
    }
    expect(overlaps(mirror, panel), 'facilitator panel').toBe(false)
    const drink = screenBox(
      viewerDrinkSpot(count, width / height),
      0.09,
      [TABLE_HEIGHT, TABLE_HEIGHT + 0.25],
      count,
      width,
      height,
    )
    expect(overlaps(mirror, drink), 'own drink').toBe(false)
    const anchors = povSeats(count)
      .slice(1)
      .map(({ body }, index) => {
        const head = screenBox([body[0], 0, body[2]], 0, [1.6, 1.6], count, width, height)
        return { id: `seat-${index}`, x: head.left, y: head.top, behind: false }
      })
    const tags = layoutTags(
      anchors,
      { width, height },
      TAG_SIZE,
      new Map(),
      [chip, panel].map((box) => ({
        x: box.left,
        y: box.top,
        width: box.right - box.left,
        height: box.bottom - box.top,
      })),
    )
    // A full table on a 480px stage leaves no spot free of tags.
    const crowded = height === 480 && count === 18
    for (const [id, tag] of crowded ? [] : tags) {
      const box = {
        left: tag.x,
        right: tag.x + TAG_SIZE.width,
        top: tag.y,
        bottom: tag.y + TAG_SIZE.height,
      }
      expect(overlaps(mirror, box), `tag of ${id}`).toBe(false)
    }
    const [x, , z] = position
    const { rx, rz } = tableSizeFor(count)
    const eye = povPose(count).position
    const towardsEye = (RAIL_CUSHION.lift + RAIL_CUSHION.radius) / (eye[1] - TABLE_HEIGHT)
    for (const side of [-1, 1]) {
      const corner = x + (side * MIRROR_SIZE.width * scale) / 2
      const felt = (corner / (rx - RAIL_BEVEL)) ** 2 + (z / (rz - RAIL_BEVEL)) ** 2
      expect(felt, 'stands on the felt').toBeLessThan(1)
      const seenX = corner + (eye[0] - corner) * towardsEye
      const seenZ = z + (eye[2] - z) * towardsEye
      expect((seenX / rx) ** 2 + (seenZ / rz) ** 2, 'foot clear of the rail').toBeLessThan(1)
    }
    const ownCard = screenBox(
      povSeats(count)[0]?.card ?? [0, 0, 0],
      0.1,
      [TABLE_HEIGHT, TABLE_HEIGHT + 0.02],
      count,
      width,
      height,
    )
    expect(overlaps(mirror, ownCard)).toBe(false)
    povSeats(count)
      .slice(1)
      .forEach((seat, index) => {
        const card = screenBox(
          seat.card,
          0.1,
          [TABLE_HEIGHT, TABLE_HEIGHT + 0.02],
          count,
          width,
          height,
        )
        expect(overlaps(mirror, card), `card of seat ${index + 1}`).toBe(false)
        const head = screenBox(seat.body, 0.2, [1.05, 1.5], count, width, height)
        expect(overlaps(mirror, head), `head of seat ${index + 1}`).toBe(false)
      })
  })
})
