import { useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { hasWebglSupport, isSoftwareRendering } from '../lib/effects/render-capability.ts'
import { resolveTable3dState } from '../lib/table3d/availability.ts'
import { EFFECT_KIND, useEffectsStore } from '../stores/effects-store.ts'
import { useMotionStore } from '../stores/motion-store.ts'
import { useTable3dStore } from '../stores/table3d-store.ts'
import { useNarrowScreen } from './use-narrow-screen.ts'

/**
 * Whether the 3D table is on, and why not when it cannot be.
 * @param measuredLayoutFits given by the room table, which measures the column itself; everyone else
 *   reads the value it publishes
 */
export function useTable3d(seatCount: number, measuredLayoutFits?: boolean) {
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
  const publishedLayoutFits = useTable3dStore((state) => state.layoutFits)
  return resolveTable3dState({
    enabled,
    webgl,
    softwareRendering,
    renderingFailed,
    narrow,
    seatCount,
    systemReducedMotion,
    motionChoice,
    budgetTripped,
    layoutFits: measuredLayoutFits ?? publishedLayoutFits,
  })
}
