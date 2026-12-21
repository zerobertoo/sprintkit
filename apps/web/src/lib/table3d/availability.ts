import type { MotionLevel } from '../motion/motion-level.ts'
import { MAX_SEATS_AROUND_TABLE_ON_DESKTOP } from '../seat-layout.ts'

export const TABLE3D_UNAVAILABLE = {
  noWebgl: 'no-webgl',
  softwareRendering: 'software-rendering',
  narrow: 'narrow-screen',
  tooManySeats: 'too-many-seats',
  reducedMotion: 'reduced-motion',
  renderingFailed: 'rendering-failed',
  trippedBudget: 'tripped-frame-budget',
  layoutDoesNotFit: 'layout-does-not-fit',
} as const
export type Table3dUnavailable = (typeof TABLE3D_UNAVAILABLE)[keyof typeof TABLE3D_UNAVAILABLE]

interface Table3dAvailabilityInput {
  webgl: boolean
  softwareRendering: boolean
  narrow: boolean
  seatCount: number
  systemReducedMotion: boolean
  motionChoice: MotionLevel | null
  // The 3D view threw or lost its WebGL context.
  renderingFailed: boolean
  budgetTripped: boolean
  // Whether the seats and the title fit around the 3D table in the room column (planTable3d).
  layoutFits: boolean
}

type Table3dAvailability = { available: true } | { available: false; reason: Table3dUnavailable }

function unavailable(reason: Table3dUnavailable): Table3dAvailability {
  return { available: false, reason }
}

// Reasons are checked from the hardest limit to the softest, so the one reported is the most fundamental.
export function table3dAvailability(input: Table3dAvailabilityInput): Table3dAvailability {
  if (!input.webgl) return unavailable(TABLE3D_UNAVAILABLE.noWebgl)
  if (input.softwareRendering) return unavailable(TABLE3D_UNAVAILABLE.softwareRendering)
  if (input.seatCount > MAX_SEATS_AROUND_TABLE_ON_DESKTOP) {
    return unavailable(TABLE3D_UNAVAILABLE.tooManySeats)
  }
  if (input.narrow) return unavailable(TABLE3D_UNAVAILABLE.narrow)
  // An explicit motion choice wins over the system, same as for the rest of the app.
  if (input.systemReducedMotion && input.motionChoice === null) {
    return unavailable(TABLE3D_UNAVAILABLE.reducedMotion)
  }
  if (input.renderingFailed) return unavailable(TABLE3D_UNAVAILABLE.renderingFailed)
  if (input.budgetTripped) return unavailable(TABLE3D_UNAVAILABLE.trippedBudget)
  // Last: it is the only reason that changes as people join or the window is resized.
  if (!input.layoutFits) return unavailable(TABLE3D_UNAVAILABLE.layoutDoesNotFit)
  return { available: true }
}

export function resolveTable3dState(input: { enabled: boolean } & Table3dAvailabilityInput): {
  active: boolean
  available: boolean
  reason: Table3dUnavailable | null
} {
  const availability = table3dAvailability(input)
  if (availability.available) {
    return { active: input.enabled, available: true, reason: null }
  }
  return { active: false, available: false, reason: availability.reason }
}
