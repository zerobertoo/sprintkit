import { Matrix4, PerspectiveCamera } from 'three'
import { describe, expect, it } from 'vitest'
import { roomTopSpace, tableAreaHeight } from '../seat-layout.ts'
import {
  rectAround,
  TABLE3D_CONTROL_BAR_GAP,
  TABLE3D_CONTROL_BAR_HEIGHT,
  type Table3dBox,
  type Table3dLayout,
  table3dBoxSize,
  table3dLayout,
  table3dSeatFootprint,
  viewProjectionOf,
} from './table-layout.ts'

// The room column at 800 and at 1872 pixels wide, on a 1000px tall window.
const narrowDesktopBox = table3dBoxSize(752, 1000, false)
const wideDesktopBox = table3dBoxSize(1200, 1000, false)

function table3dLayoutFits({
  seatCount,
  columnWidth,
  viewportHeight,
  withGroups,
}: {
  seatCount: number
  columnWidth: number
  viewportHeight: number
  withGroups: boolean
}): boolean {
  const box = table3dBoxSize(columnWidth, viewportHeight, withGroups)
  return table3dLayout({ seatCount, box, withGroups }).fits
}

type Rect = ReturnType<typeof rectAround>

function overlaps(first: Rect, second: Rect): boolean {
  return (
    first.left < second.left + second.width &&
    second.left < first.left + first.width &&
    first.top < second.top + second.height &&
    second.top < first.top + first.height
  )
}

function threeViewProjection(layout: Table3dLayout, box: Table3dBox): number[] {
  const { camera } = layout
  const reference = new PerspectiveCamera(camera.fovDegrees, box.width / box.height, 0.1, 100)
  reference.position.set(camera.position.x, camera.position.y, camera.position.z)
  reference.lookAt(camera.target.x, camera.target.y, camera.target.z)
  reference.updateMatrixWorld()
  return new Matrix4().multiplyMatrices(reference.projectionMatrix, reference.matrixWorldInverse)
    .elements
}

describe('table3dBoxSize', () => {
  it('keeps the box proportional to the column width when the window is tall enough', () => {
    const box = table3dBoxSize(752, 1400, false)
    expect(box.width).toBe(752)
    expect(box.height / box.width).toBeCloseTo(0.7, 2)
  })

  it('leaves room for the card note row and the control bar above the deck', () => {
    const box = table3dBoxSize(1200, 900, false)
    expect(box.height).toBeLessThan(tableAreaHeight(900) - TABLE3D_CONTROL_BAR_HEIGHT)
    // Header 63, top space 63, note row 46 + 24, bar gap 12, bar 96 and deck 176 leave 420px.
    expect(box.height).toBe(420)
  })

  it('leaves the page without a scrollbar before the reveal, with or without groups', () => {
    for (const viewportHeight of [900, 1000, 1080]) {
      for (const columnWidth of [752, 772, 814, 1000, 1184, 1200]) {
        for (const withGroups of [false, true]) {
          // The facilitator's group controls measured 1167px in a row (pt-BR) and wrap below that,
          // then a 24px gap above the table; the deck gains a turn row, and the group results show
          // under the table from the start. The room ends with 32px of padding, which the 3D table
          // cancels while nothing follows it.
          const groupControlRows = columnWidth >= 1167 ? 1 : 2
          const groupControlsHeight = withGroups ? groupControlRows * 48 - 4 + 24 : 0
          const groupResultsHeight = withGroups ? 24 + 48 : 0
          const deckHeight = 176 + (withGroups ? 24 + 4 : 0)
          const tableTop = 63 + roomTopSpace(viewportHeight) + 46 + 24 + groupControlsHeight
          const box = table3dBoxSize(columnWidth, viewportHeight, withGroups)
          // A box of no height is never offered, so it cannot overflow anything.
          if (box.height === 0) continue
          const pageHeight =
            tableTop +
            box.height +
            TABLE3D_CONTROL_BAR_GAP +
            TABLE3D_CONTROL_BAR_HEIGHT +
            groupResultsHeight +
            (withGroups ? 32 : 0) +
            deckHeight
          expect(
            pageHeight,
            `${columnWidth}x${viewportHeight}, groups ${withGroups}`,
          ).toBeLessThanOrEqual(viewportHeight)
        }
      }
    }
  })
})

describe('table3dSeatFootprint', () => {
  it('holds the 44px avatar target and one 18px name line, with the 4px the badges overhang', () => {
    expect(table3dSeatFootprint(false)).toEqual({ width: 88, height: 4 + 44 + 2 + 18 })
  })

  it('adds the 18px group row only with groups', () => {
    expect(table3dSeatFootprint(true).height).toBe(table3dSeatFootprint(false).height + 18)
  })

  it('is what the layout reserves for each seat', () => {
    const box = table3dBoxSize(1200, 1200, false)
    for (const withGroups of [false, true]) {
      expect(table3dLayout({ seatCount: 5, box, withGroups }).seatSize).toEqual(
        table3dSeatFootprint(withGroups),
      )
    }
  })
})

describe('the group controls reserve', () => {
  it('drops to one row from 1167px of column, the pt-BR width measured in the room', () => {
    const oneRow = table3dBoxSize(1167, 1000, true)
    const twoRows = table3dBoxSize(1166, 1000, true)
    expect(oneRow.height - twoRows.height).toBe(48)
  })
})

describe('table3dLayout', () => {
  it('builds the same view-projection matrix as a three.js camera with the same pose', () => {
    for (const box of [narrowDesktopBox, wideDesktopBox]) {
      const layout = table3dLayout({ seatCount: 5, box, withGroups: false })
      const expected = threeViewProjection(layout, box)
      viewProjectionOf(layout.camera).forEach((value, index) => {
        expect(value).toBeCloseTo(expected[index] ?? Number.NaN, 9)
      })
    }
  })

  it('puts the viewer at the bottom centre, nearest to the screen', () => {
    const layout = table3dLayout({ seatCount: 7, box: wideDesktopBox, withGroups: false })
    const viewer = layout.seats[0]
    expect(viewer?.x).toBeCloseTo(wideDesktopBox.width / 2)
    expect(viewer?.y).toBe(Math.max(...layout.seats.map((seat) => seat.y)))
  })

  it('places the title on the felt, inside the box', () => {
    const layout = table3dLayout({ seatCount: 3, box: wideDesktopBox, withGroups: false })
    expect(layout.center.x).toBeCloseTo(wideDesktopBox.width / 2)
    expect(layout.center.y).toBeGreaterThan(layout.felt.top)
    expect(layout.center.y).toBeLessThan(layout.felt.top + layout.felt.height)
  })

  it('reserves the title as one line, since it never wraps', () => {
    // One text-2xl leading-tight line (30px), the 4px margin and the 16px status line.
    const layout = table3dLayout({ seatCount: 3, box: wideDesktopBox, withGroups: false })
    expect(layout.centerSize).toEqual({ width: 256, height: 50 })
  })

  it('does not move the camera or the table in a given box when the seat count or badges change', () => {
    const three = table3dLayout({ seatCount: 3, box: wideDesktopBox, withGroups: false })
    const nine = table3dLayout({ seatCount: 9, box: wideDesktopBox, withGroups: true })
    expect(nine.camera).toEqual(three.camera)
    expect(nine.center).toEqual(three.center)
    expect(nine.felt).toEqual(three.felt)
  })

  it('never reports a fit with a seat outside the box, on the title or over another seat', () => {
    for (const box of [narrowDesktopBox, wideDesktopBox, table3dBoxSize(1184, 900, false)]) {
      for (const withGroups of [false, true]) {
        for (let seatCount = 1; seatCount <= 18; seatCount += 1) {
          const layout = table3dLayout({ seatCount, box, withGroups })
          if (!layout.fits) continue
          const seatRects = layout.seats.map((seat) => rectAround(seat, layout.seatSize))
          const centerRect = rectAround(layout.center, layout.centerSize)
          seatRects.forEach((rect, index) => {
            expect(rect.left).toBeGreaterThanOrEqual(0)
            expect(rect.top).toBeGreaterThanOrEqual(0)
            expect(rect.left + rect.width).toBeLessThanOrEqual(box.width)
            expect(rect.top + rect.height).toBeLessThanOrEqual(box.height)
            expect(overlaps(rect, centerRect)).toBe(false)
            for (const other of seatRects.slice(index + 1)) {
              expect(overlaps(rect, other)).toBe(false)
            }
          })
        }
      }
    }
  })
})

describe('table3dLayoutFits', () => {
  const fitsAt = (seatCount: number, columnWidth: number, viewportHeight: number) =>
    table3dLayoutFits({ seatCount, columnWidth, viewportHeight, withGroups: false })

  it('holds up to 8 seats on the narrowest desktop column of a 900px tall window', () => {
    for (let seatCount = 1; seatCount <= 8; seatCount += 1) {
      expect(fitsAt(seatCount, 752, 900), `${seatCount} seats`).toBe(true)
    }
  })

  it('does not hold 18 seats on any desktop column, so a crowd keeps the 2D table', () => {
    for (const columnWidth of [752, 1184, 1200]) expect(fitsAt(18, columnWidth, 1000)).toBe(false)
  })

  it('holds more seats on a taller window', () => {
    expect(fitsAt(14, 1200, 1000)).toBe(true)
    expect(fitsAt(14, 1200, 900)).toBe(false)
  })

  it('does not fit a window too short for the box at all', () => {
    expect(fitsAt(3, 1200, 500)).toBe(false)
  })

  it('needs more room when the seats carry a group badge', () => {
    const withGroups = { seatCount: 8, columnWidth: 752, viewportHeight: 900 }
    expect(table3dLayoutFits({ ...withGroups, withGroups: false })).toBe(true)
    expect(table3dLayoutFits({ ...withGroups, withGroups: true })).toBe(false)
  })

  it('never offers fewer seats on a taller window, groups or not', () => {
    const seatsHeld = (columnWidth: number, viewportHeight: number, withGroups: boolean) => {
      let held = 0
      while (
        held < 18 &&
        table3dLayoutFits({ seatCount: held + 1, columnWidth, viewportHeight, withGroups })
      ) {
        held += 1
      }
      return held
    }
    for (const columnWidth of [752, 1000, 1184, 1200]) {
      for (const withGroups of [false, true]) {
        let previous = 0
        for (let viewportHeight = 700; viewportHeight <= 1400; viewportHeight += 20) {
          const held = seatsHeld(columnWidth, viewportHeight, withGroups)
          expect(
            held,
            `${columnWidth}x${viewportHeight}, groups ${withGroups}`,
          ).toBeGreaterThanOrEqual(previous)
          previous = held
        }
      }
    }
  })

  it('keeps the nearest seat inside the box when the seats carry group badges', () => {
    const box = table3dBoxSize(1200, 1200, true)
    const layout = table3dLayout({ seatCount: 3, box, withGroups: true })
    const viewer = layout.seats[0]
    if (!viewer) throw new Error('missing viewer seat')
    expect(viewer.y + layout.seatSize.height / 2).toBeLessThanOrEqual(box.height)
    expect(layout.fits).toBe(true)
  })

  it('gives the group rows their height, so groups on a narrow column keep the 2D table', () => {
    expect(
      table3dLayoutFits({
        viewportHeight: 1000,
        withGroups: true,
        seatCount: 7,
        columnWidth: 1200,
      }),
    ).toBe(true)
    expect(
      table3dLayoutFits({ viewportHeight: 900, withGroups: true, seatCount: 3, columnWidth: 752 }),
    ).toBe(false)
  })
})

describe('table outline', () => {
  const layout = table3dLayout({ seatCount: 4, box: wideDesktopBox, withGroups: false })
  const xs = layout.outline.map((point) => point.x)
  const ys = layout.outline.map((point) => point.y)

  it('runs outside the whole table, not just around the felt', () => {
    expect(Math.min(...xs)).toBeLessThan(layout.felt.left)
    expect(Math.max(...xs)).toBeGreaterThan(layout.felt.left + layout.felt.width)
    expect(Math.min(...ys)).toBeLessThan(layout.felt.top)
    expect(Math.max(...ys)).toBeGreaterThan(layout.felt.top + layout.felt.height)
  })

  it('follows the perspective, so the far end is narrower than the near end', () => {
    const widthOf = (points: typeof layout.outline) => {
      const sideXs = points.map((point) => point.x)
      return Math.max(...sideXs) - Math.min(...sideXs)
    }
    const flatEndsAt = (edge: number) =>
      widthOf(layout.outline.filter((point) => Math.abs(point.y - edge) < 1))

    expect(flatEndsAt(Math.min(...ys))).toBeLessThan(flatEndsAt(Math.max(...ys)))
  })

  it('stays inside the reserved box', () => {
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...xs)).toBeLessThanOrEqual(wideDesktopBox.width)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...ys)).toBeLessThanOrEqual(wideDesktopBox.height)
  })

  it('never crosses itself: every corner turns the same way', () => {
    const points = layout.outline
    const turns = points.map((point, index) => {
      const next = points[(index + 1) % points.length] ?? point
      const after = points[(index + 2) % points.length] ?? point
      return Math.sign(
        (next.x - point.x) * (after.y - next.y) - (next.y - point.y) * (after.x - next.x),
      )
    })
    expect(new Set(turns).size).toBe(1)
  })
})
