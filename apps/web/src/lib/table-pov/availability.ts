import type { MotionLevel } from '../motion/motion-level.ts'
import { MAX_SEATS_AROUND_TABLE_ON_DESKTOP } from '../seat-layout.ts'

export const POV_MIN_STAGE_HEIGHT = 480

const RETURN_HEIGHT_MARGIN = 24

/** A window sitting on the limit would swap the table back and forth, so coming back takes some room to spare. */
export function settledStageHeight(previous: number, next: number): number {
  const comingBack = previous < POV_MIN_STAGE_HEIGHT && next >= POV_MIN_STAGE_HEIGHT
  return comingBack && next < POV_MIN_STAGE_HEIGHT + RETURN_HEIGHT_MARGIN ? previous : next
}

export const POV_UNAVAILABLE = {
  noWebgl: 'no-webgl',
  softwareRendering: 'software-rendering',
  narrow: 'narrow-screen',
  tooManySeats: 'too-many-seats',
  reducedMotion: 'reduced-motion',
  renderingFailed: 'rendering-failed',
  trippedBudget: 'tripped-frame-budget',
  stageTooShort: 'stage-too-short',
} as const
export type PovUnavailable = (typeof POV_UNAVAILABLE)[keyof typeof POV_UNAVAILABLE]

export interface PovAvailabilityInput {
  webgl: boolean
  softwareRendering: boolean
  narrow: boolean
  seatCount: number
  systemReducedMotion: boolean
  motionChoice: MotionLevel | null
  // The 3D view threw or lost its WebGL context.
  renderingFailed: boolean
  budgetTripped: boolean
  // The window height left under the header.
  stageHeight: number
}

type PovAvailability = { available: true } | { available: false; reason: PovUnavailable }

function unavailable(reason: PovUnavailable): PovAvailability {
  return { available: false, reason }
}

// Reasons are checked from the hardest limit to the softest, so the one reported is the most fundamental.
export function povAvailability(input: PovAvailabilityInput): PovAvailability {
  if (!input.webgl) return unavailable(POV_UNAVAILABLE.noWebgl)
  if (input.softwareRendering) return unavailable(POV_UNAVAILABLE.softwareRendering)
  if (input.seatCount > MAX_SEATS_AROUND_TABLE_ON_DESKTOP) {
    return unavailable(POV_UNAVAILABLE.tooManySeats)
  }
  if (input.narrow) return unavailable(POV_UNAVAILABLE.narrow)
  // An explicit motion choice wins over the system, same as for the rest of the app.
  if (input.systemReducedMotion && input.motionChoice === null) {
    return unavailable(POV_UNAVAILABLE.reducedMotion)
  }
  if (input.renderingFailed) return unavailable(POV_UNAVAILABLE.renderingFailed)
  if (input.budgetTripped) return unavailable(POV_UNAVAILABLE.trippedBudget)
  // Last: it is the only reason that changes as the window is resized.
  if (input.stageHeight < POV_MIN_STAGE_HEIGHT) return unavailable(POV_UNAVAILABLE.stageTooShort)
  return { available: true }
}
