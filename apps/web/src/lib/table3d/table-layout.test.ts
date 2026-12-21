import { Matrix4, PerspectiveCamera } from 'three'
import { describe, expect, it } from 'vitest'
import { tableAreaHeight } from '../seat-layout.ts'
import {
  rectAround,
  TABLE3D_CONTROL_BAR_HEIGHT,
  type Table3dBox,
  type Table3dLayout,
  table3dBoxSize,
  table3dLayout,
  table3dLayoutFits,
  viewProjectionOf,
} from './table-layout.ts'

// The room column at 800 and at 1872 pixels wide, on a 1000px tall window.
const narrowDesktopBox = table3dBoxSize(752, 1000)
const wideDesktopBox = table3dBoxSize(1200, 1000)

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
    const box = table3dBoxSize(752, 1400)
    expect(box.width).toBe(752)
    expect(box.height / box.width).toBeCloseTo(0.7, 2)
  })

  it('leaves room for the card note row and the control bar above the deck', () => {
    const box = table3dBoxSize(1200, 900)
    expect(box.height).toBeLessThan(tableAreaHeight(900) - TABLE3D_CONTROL_BAR_HEIGHT)
    // Header 63, top space 63, note row 46 + 24, bar gap 12, bar 96 and deck 176 leave 420px.
    expect(box.height).toBe(420)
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

  it('does not move the camera or the table when the seat count or groups change', () => {
    const three = table3dLayout({ seatCount: 3, box: wideDesktopBox, withGroups: false })
    const nine = table3dLayout({ seatCount: 9, box: wideDesktopBox, withGroups: true })
    expect(nine.camera).toEqual(three.camera)
    expect(nine.center).toEqual(three.center)
    expect(nine.felt).toEqual(three.felt)
  })

  it('never reports a fit with a seat outside the box, on the title or over another seat', () => {
    for (const box of [narrowDesktopBox, wideDesktopBox, table3dBoxSize(1184, 900)]) {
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
    expect(fitsAt(11, 1200, 1000)).toBe(true)
    expect(fitsAt(11, 1200, 900)).toBe(false)
  })

  it('does not fit a window too short for the box at all', () => {
    expect(fitsAt(3, 1200, 500)).toBe(false)
  })

  it('needs more room when the seats carry a group badge', () => {
    const withGroups = { seatCount: 8, columnWidth: 752, viewportHeight: 900 }
    expect(table3dLayoutFits({ ...withGroups, withGroups: false })).toBe(true)
    expect(table3dLayoutFits({ ...withGroups, withGroups: true })).toBe(false)
  })
})
