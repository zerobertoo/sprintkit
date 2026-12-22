import { describe, expect, it } from 'vitest'
import { handLayout, handLift, stagePointToCameraSpace } from './hand-layout.ts'

const wide = { width: 1872, height: 940 }
const narrow = { width: 800, height: 840 }

describe('handLayout', () => {
  it('fans ten cards in one row on a wide stage', () => {
    expect(handLayout(10, wide).rows).toBe(1)
  })

  it('uses two rows when twenty cards would be too thin to hit', () => {
    expect(handLayout(20, narrow).rows).toBe(2)
  })

  it('always leaves 44 px of each card to click and keeps every card on the stage', () => {
    for (const stage of [wide, narrow]) {
      for (const count of [1, 3, 10, 14, 20]) {
        const { cards, cardWidthPx } = handLayout(count, stage)
        expect(cards).toHaveLength(count)
        for (const card of cards) {
          expect(card.visibleWidthPx).toBeGreaterThanOrEqual(44)
          expect(card.x - cardWidthPx / 2).toBeGreaterThanOrEqual(0)
          expect(card.x + cardWidthPx / 2).toBeLessThanOrEqual(stage.width)
        }
      }
    }
  })

  it('curves the fan, lowest at the ends and tilted outward', () => {
    const { cards } = handLayout(9, wide)
    expect(cards[0]?.y).toBeGreaterThan(cards[4]?.y ?? Number.POSITIVE_INFINITY)
    expect(cards[0]?.rotation).toBeLessThan(0)
    expect(cards[8]?.rotation).toBeGreaterThan(0)
  })
})

describe('stagePointToCameraSpace', () => {
  it('puts the middle of the stage straight ahead', () => {
    expect(stagePointToCameraSpace(936, 470, wide, 60, 1)).toEqual([0, 0, -1])
  })

  it('reaches the top edge of the view at the top of the stage', () => {
    const [, y] = stagePointToCameraSpace(936, 0, wide, 60, 1)
    expect(y).toBeCloseTo(Math.tan(Math.PI / 6))
  })
})

describe('handLift', () => {
  it('leaves 44 px of an upper card to click when the card below is chosen and hovered', () => {
    for (const count of [16, 17, 20]) {
      const { cards, cardWidthPx, rows } = handLayout(count, narrow)
      expect(rows).toBe(2)
      const lift = handLift({ rows, cardWidthPx, chosen: true, raised: true, lowered: false })
      const perRow = Math.ceil(count / rows)
      for (const upper of cards.slice(0, perRow)) {
        const below = cards
          .slice(perRow)
          .filter((lower) => Math.abs(lower.x - upper.x) < cardWidthPx)
        for (const lower of below) expect(lower.y - lift - upper.y).toBeGreaterThanOrEqual(44)
      }
    }
  })

  it('drops a locked hand below its place', () => {
    const still = { rows: 1 as const, cardWidthPx: 80, chosen: true, raised: true }
    expect(handLift({ ...still, lowered: true })).toBeLessThan(0)
  })
})
