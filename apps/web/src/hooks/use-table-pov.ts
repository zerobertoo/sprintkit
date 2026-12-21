import { useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { hasWebglSupport, isSoftwareRendering } from '../lib/effects/render-capability.ts'
import { povAvailability } from '../lib/table-pov/availability.ts'
import { readStoredPovFlag } from '../lib/table-pov/preference.ts'
import { EFFECT_KIND, useEffectsStore } from '../stores/effects-store.ts'
import { useMotionStore } from '../stores/motion-store.ts'
import { useTable3dStore } from '../stores/table3d-store.ts'
import { useNarrowScreen } from './use-narrow-screen.ts'

function readFlag(): boolean {
  try {
    return readStoredPovFlag(window.localStorage)
  } catch {
    return false
  }
}

/** Whether the room shows the first-person stage: the hidden flag and the 3D toggle are both on. */
export function useTablePov(seatCount: number, stageHeight: number): { active: boolean } {
  const [flagged] = useState(readFlag)
  const [webgl] = useState(hasWebglSupport)
  const [softwareRendering] = useState(isSoftwareRendering)
  const narrow = useNarrowScreen()
  const systemReducedMotion = useReducedMotion() === true
  const motionChoice = useMotionStore((state) => state.choice)
  const budgetTripped = useEffectsStore((state) => state.trippedEffects[EFFECT_KIND.table3d])
  const renderingFailed = useEffectsStore(
    (state) => state.trippedEffects[EFFECT_KIND.table3dFailure],
  )
  const enabled = useTable3dStore((state) => state.enabled)
  const { available } = povAvailability({
    webgl,
    softwareRendering,
    renderingFailed,
    narrow,
    seatCount,
    systemReducedMotion,
    motionChoice,
    budgetTripped,
    stageHeight,
  })
  return { active: flagged && enabled && available }
}
