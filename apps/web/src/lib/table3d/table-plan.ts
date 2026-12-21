import { seatCardPlan } from './seat-card-layout.ts'
import { type Table3dLayout, table3dBoxSize, table3dLayout } from './table-layout.ts'

// The widest classic scrollbar: what the column loses when the page starts to scroll.
export const SCROLLBAR_WIDTH_ALLOWANCE = 17

interface Table3dPlanInput {
  seatCount: number
  columnWidth: number
  viewportHeight: number
  withGroups: boolean
}

export interface Table3dPlan {
  layout: Table3dLayout
  cardWidth: number
  // Seats, title and cards all have their room, so the 3D table can be offered.
  fits: boolean
}

function planAtWidth({
  seatCount,
  columnWidth,
  viewportHeight,
  withGroups,
}: Table3dPlanInput): Table3dPlan {
  const box = table3dBoxSize(columnWidth, viewportHeight, withGroups)
  const layout = table3dLayout({ seatCount, box, withGroups })
  const cards = seatCardPlan(box, withGroups)
  return { layout, cardWidth: cards.width, fits: layout.fits && seatCount <= cards.capacity }
}

/**
 * The 3D table for this column, with hysteresis: once it fits, a column narrowed by no more than a
 * scrollbar keeps it. Otherwise a scrollbar that comes and goes with the table would swap 2D and 3D
 * without end.
 * @param wasFitting whether the previous plan fitted
 */
export function planTable3d({
  wasFitting,
  ...input
}: Table3dPlanInput & { wasFitting: boolean }): Table3dPlan {
  const measured = planAtWidth(input)
  if (measured.fits || !wasFitting) return measured
  const widened = planAtWidth({
    ...input,
    columnWidth: input.columnWidth + SCROLLBAR_WIDTH_ALLOWANCE,
  })
  return widened.fits ? widened : measured
}
