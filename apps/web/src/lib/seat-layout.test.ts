import { describe, expect, it } from 'vitest'
import {
  COMFORTABLE_TABLE_SCALE,
  COMPACT_SEATS_FROM,
  fitPhoneTable,
  fitTableToScreen,
  MAX_SEATS_AROUND_TABLE_ON_DESKTOP,
  MAX_SEATS_AROUND_TABLE_ON_PHONE,
  MAX_TABLE_SCALE,
  MIN_TABLE_SCALE,
  phoneSeatsBySide,
  RESULTS_HEIGHT,
  requiredTableLayoutHeight,
  requiredTableLayoutWidth,
  seatsBySide,
  tableAreaHeight,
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

  it('keeps an odd bottom row, so the viewer sits exactly at the centre', () => {
    for (let total = 1; total <= 30; total++) {
      const { bottom } = seatsBySide(total)
      expect(bottom.length % 2).toBe(1)
      expect(bottom[(bottom.length - 1) / 2]).toBe(0)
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

describe('requiredTableLayoutHeight', () => {
  it('counts the top row even when the third person leaves it empty', () => {
    expect(seatsBySide(3).top).toEqual([])
    expect(requiredTableLayoutHeight(seatsBySide(3))).toBe(
      requiredTableLayoutHeight(seatsBySide(2)),
    )
  })

  it('asks for more height when groups add a badge row to every seat', () => {
    const sides = seatsBySide(7)
    expect(requiredTableLayoutHeight(sides, true)).toBeGreaterThan(requiredTableLayoutHeight(sides))
  })
})

describe('tableAreaHeight', () => {
  const area = { viewportHeight: 700, tableTop: 60, cardCount: 10, layoutWidth: 1100 }

  it('leaves room for the pinned deck, and more of it with groups', () => {
    expect(tableAreaHeight(area)).toBeGreaterThan(tableAreaHeight({ ...area, withGroups: true }))
  })

  it('leaves more room when a long deck wraps into another row', () => {
    const narrow = { ...area, layoutWidth: 752 }
    expect(tableAreaHeight({ ...narrow, cardCount: 20 })).toBeLessThan(tableAreaHeight(narrow))
    expect(tableAreaHeight({ ...area, cardCount: 16 })).toBe(tableAreaHeight(area))
  })

  it('gives the whole screen to the table when the deck is not pinned', () => {
    const short = { ...area, tableTop: 100 }
    expect(tableAreaHeight({ ...short, viewportHeight: 500 })).toBeGreaterThan(
      tableAreaHeight({ ...short, viewportHeight: 520 }),
    )
  })
})

describe('fitTableToScreen', () => {
  const fit = { sides: seatsBySide(5), layoutWidth: 1100, availableHeight: 480 }

  it('shrinks to fit a shorter or narrower screen', () => {
    expect(fitTableToScreen({ ...fit, availableHeight: 340 }).scale).toBeLessThan(1)
    expect(fitTableToScreen({ ...fit, layoutWidth: 600 }).scale).toBeLessThan(1)
  })

  it('grows on a big screen, up to the maximum', () => {
    const big = fitTableToScreen({ ...fit, layoutWidth: 2000, availableHeight: 900 })
    expect(big.scale).toBe(MAX_TABLE_SCALE)
    expect(big.topSpace).toBeGreaterThan(0)
  })

  it('only grows past the comfortable size while the results still fit under the table', () => {
    const roomy = { sides: seatsBySide(5), layoutWidth: 2000 }
    const height = requiredTableLayoutHeight(roomy.sides)
    const tight = fitTableToScreen({ ...roomy, availableHeight: height * COMFORTABLE_TABLE_SCALE })
    expect(tight.scale).toBe(COMFORTABLE_TABLE_SCALE)

    const availableHeight = height * MAX_TABLE_SCALE + RESULTS_HEIGHT
    const tall = fitTableToScreen({ ...roomy, availableHeight })
    expect(tall.scale).toBe(MAX_TABLE_SCALE)
    expect(tall.topSpace).toBe(0)

    const grouped = requiredTableLayoutHeight(roomy.sides, true)
    const withGroups = fitTableToScreen({
      ...roomy,
      availableHeight: grouped * MAX_TABLE_SCALE + RESULTS_HEIGHT,
      withGroups: true,
    })
    expect(withGroups.scale).toBe(COMFORTABLE_TABLE_SCALE)
  })

  it('widens the table only where the wider one fits', () => {
    const sides = seatsBySide(5)
    const width = requiredTableLayoutWidth(sides, false, WIDE_TABLE_MIN_WIDTH)
    const fit = (layoutWidth: number) =>
      fitTableToScreen({ sides, layoutWidth, availableHeight: 2000 })

    expect(fit(width).wide).toBe(true)
    expect(fit(width - 1).wide).toBe(false)
  })

  it('never shrinks below the readable minimum', () => {
    expect(fitTableToScreen({ ...fit, availableHeight: 100 })).toEqual({
      scale: MIN_TABLE_SCALE,
      topSpace: 0,
      wide: true,
    })
  })
})

describe('phoneSeatsBySide', () => {
  it('seats everyone once, with the viewer alone at the bottom', () => {
    for (let total = 1; total <= MAX_SEATS_AROUND_TABLE_ON_PHONE; total++) {
      const sides = phoneSeatsBySide(total)
      expect(sides.bottom).toEqual([0])
      const seated = [...sides.top, ...sides.bottom, ...sides.left, ...sides.right]
      expect(seated.sort((a, b) => a - b)).toEqual(Array.from({ length: total }, (_, i) => i))
    }
  })

  it('never puts more than four on a row or a side', () => {
    for (let total = 1; total <= MAX_SEATS_AROUND_TABLE_ON_PHONE; total++) {
      const { top, left, right } = phoneSeatsBySide(total)
      expect(Math.max(top.length, left.length, right.length)).toBeLessThanOrEqual(4)
    }
  })

  it('puts two people face to face and goes clockwise from the viewer', () => {
    expect(phoneSeatsBySide(2).top).toEqual([1])
    expect(phoneSeatsBySide(7)).toEqual({ bottom: [0], left: [2, 1], top: [3, 4], right: [5, 6] })
  })
})

describe('fitPhoneTable', () => {
  it('stretches the table on a taller phone, up to a limit', () => {
    expect(fitPhoneTable(800).tableHeight).toBeGreaterThan(fitPhoneTable(600).tableHeight)
    expect(fitPhoneTable(1400).tableHeight).toBe(360)
  })

  it('keeps a minimum table and no extra space on a short phone', () => {
    expect(fitPhoneTable(500)).toEqual({ tableHeight: 208, topSpace: 0 })
  })

  it('gives the seat rows more room once seats carry a group name', () => {
    expect(fitPhoneTable(700, true).tableHeight).toBe(fitPhoneTable(700).tableHeight - 36)
  })
})
