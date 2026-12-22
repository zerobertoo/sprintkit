import {
  TABLE3D_UNAVAILABLE,
  type Table3dUnavailable,
  table3dAvailability,
} from '../table3d/availability.ts'

export const POV_MIN_STAGE_HEIGHT = 480

export const POV_UNAVAILABLE = { ...TABLE3D_UNAVAILABLE, stageTooShort: 'stage-too-short' } as const
export type PovUnavailable = Table3dUnavailable | typeof POV_UNAVAILABLE.stageTooShort

export type PovAvailabilityInput = Omit<Parameters<typeof table3dAvailability>[0], 'layoutFits'> & {
  stageHeight: number
}

type PovAvailability = { available: true } | { available: false; reason: PovUnavailable }

// The stage height comes last: it is the only reason that changes as the window is resized.
export function povAvailability({ stageHeight, ...input }: PovAvailabilityInput): PovAvailability {
  const base = table3dAvailability({ ...input, layoutFits: true })
  if (!base.available) return base
  if (stageHeight < POV_MIN_STAGE_HEIGHT) {
    return { available: false, reason: POV_UNAVAILABLE.stageTooShort }
  }
  return { available: true }
}
