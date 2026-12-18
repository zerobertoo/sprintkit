import { describe, expect, it } from 'vitest'
import {
  COMPACT_SEATS_FROM,
  MAX_SEATS_AROUND_TABLE_ON_DESKTOP,
  NARROW_TABLE_MIN_WIDTH,
  requiredTableLayoutWidth,
  seatsBySide,
  WIDE_TABLE_MIN_WIDTH,
} from './seat-layout.ts'

function seatedIndexes(total: number) {
  const sides = seatsBySide(total)
  return [...sides.top, ...sides.bottom, ...sides.left, ...sides.right].sort((a, b) => a - b)
}

describe('seatsBySide', () => {
  it('seats everyone exactly once, from 1 to 30 people', () => {
    for (let total = 1; total <= 30; total++) {
      expect(seatedIndexes(total)).toEqual(Array.from({ length: total }, (_, index) => index))
    }
  })

  it('keeps the viewer in the middle of the bottom row', () => {
    for (let total = 1; total <= 20; total++) {
      const { bottom } = seatsBySide(total)
      expect(bottom[Math.floor((bottom.length - 1) / 2)]).toBe(0)
    }
  })

  it('puts two people face to face', () => {
    expect(seatsBySide(2)).toEqual({ bottom: [0], top: [1], left: [], right: [] })
  })

  it('balances 15 people with three at each end', () => {
    const sides = seatsBySide(15)
    expect(sides.left).toHaveLength(3)
    expect(sides.right).toHaveLength(3)
    expect(sides.top).toHaveLength(4)
    expect(sides.bottom).toHaveLength(5)
  })

  it('goes clockwise from the viewer', () => {
    const sides = seatsBySide(15)
    const clockwise = [
      ...sides.bottom.slice(0, sides.bottom.indexOf(0) + 1).reverse(),
      ...[...sides.left].reverse(),
      ...sides.top,
      ...sides.right,
      ...[...sides.bottom.slice(sides.bottom.indexOf(0) + 1)].reverse(),
    ]
    expect(clockwise).toEqual(Array.from({ length: 15 }, (_, index) => index))
  })
})

describe('requiredTableLayoutWidth with a wide table', () => {
  it('asks for more room than the narrow table, by the difference between the two', () => {
    for (const total of [3, 6, 9]) {
      const sides = seatsBySide(total)
      const compact = total >= COMPACT_SEATS_FROM
      const narrow = requiredTableLayoutWidth(sides, compact, NARROW_TABLE_MIN_WIDTH)
      const wide = requiredTableLayoutWidth(sides, compact, WIDE_TABLE_MIN_WIDTH)
      expect(wide).toBeGreaterThanOrEqual(narrow)
      expect(wide - narrow).toBeLessThanOrEqual(WIDE_TABLE_MIN_WIDTH - NARROW_TABLE_MIN_WIDTH)
    }
  })

  it('uses the narrow table by default', () => {
    const sides = seatsBySide(5)
    expect(requiredTableLayoutWidth(sides, false)).toBe(
      requiredTableLayoutWidth(sides, false, NARROW_TABLE_MIN_WIDTH),
    )
  })
})

describe('requiredTableLayoutWidth', () => {
  it('grows with the widest row', () => {
    expect(requiredTableLayoutWidth(seatsBySide(20), true)).toBeGreaterThan(
      requiredTableLayoutWidth(seatsBySide(8), true),
    )
  })

  it('fits everyone up to the desktop cap in the widest room column', () => {
    const widestRoomColumn = 936
    for (let total = 1; total <= MAX_SEATS_AROUND_TABLE_ON_DESKTOP; total++) {
      const compact = total >= COMPACT_SEATS_FROM
      expect(requiredTableLayoutWidth(seatsBySide(total), compact)).toBeLessThanOrEqual(
        widestRoomColumn,
      )
    }
  })
})
