import { describe, expect, it } from 'vitest'
import { planTable3d, SCROLLBAR_WIDTH_ALLOWANCE } from './table-plan.ts'

const ROOM = { seatCount: 8, viewportHeight: 1000, withGroups: false }

function fitsFromScratch(columnWidth: number): boolean {
  return planTable3d({ ...ROOM, columnWidth, wasFitting: false }).fits
}

// The narrowest column that holds the room without any help from having held it before.
function narrowestFittingWidth(): number {
  for (let columnWidth = 752; columnWidth <= 1200; columnWidth += 1) {
    if (fitsFromScratch(columnWidth)) return columnWidth
  }
  throw new Error('no column holds the room')
}

describe('planTable3d', () => {
  const threshold = narrowestFittingWidth()

  it('stays in 3D when a scrollbar takes the column just under what fits', () => {
    const columnWidth = threshold - SCROLLBAR_WIDTH_ALLOWANCE
    expect(fitsFromScratch(columnWidth)).toBe(false)
    const plan = planTable3d({ ...ROOM, columnWidth, wasFitting: true })
    expect(plan.fits).toBe(true)
    // Drawn as the column that fits, so the cards and seats keep a clear layout.
    expect(plan.layout.box.width).toBe(threshold)
  })

  it('leaves 3D when the column misses by more than a scrollbar', () => {
    const columnWidth = threshold - SCROLLBAR_WIDTH_ALLOWANCE - 1
    expect(planTable3d({ ...ROOM, columnWidth, wasFitting: true }).fits).toBe(false)
  })

  it('does not enter 3D on the strength of the allowance', () => {
    expect(planTable3d({ ...ROOM, columnWidth: threshold - 1, wasFitting: false }).fits).toBe(false)
  })

  it('uses the measured column whenever it fits', () => {
    const plan = planTable3d({ ...ROOM, columnWidth: 1200, wasFitting: true })
    expect(plan.layout.box.width).toBe(1200)
  })

  it('does not fit more seats than the cards allow', () => {
    const plan = planTable3d({ ...ROOM, seatCount: 18, columnWidth: 1200, wasFitting: false })
    expect(plan.fits).toBe(false)
  })
})
