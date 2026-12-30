import { useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { hasWebglSupport, isSoftwareRendering } from '../lib/effects/render-capability.ts'
import { povAvailability } from '../lib/table-pov/availability.ts'
import { EFFECT_KIND, useEffectsStore } from '../stores/effects-store.ts'
import { useMotionStore } from '../stores/motion-store.ts'
import { useTable3dStore } from '../stores/table3d-store.ts'
import { useNarrowScreen } from './use-narrow-screen.ts'

export function useTable3d(seatCount: number, measuredStageHeight?: number) {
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
  const publishedStageHeight = useTable3dStore((state) => state.stageHeight)
  const availability = povAvailability({
    webgl,
    softwareRendering,
    renderingFailed,
    narrow,
    seatCount,
    systemReducedMotion,
    motionChoice,
    budgetTripped,
    stageHeight: measuredStageHeight ?? publishedStageHeight,
  })
  return {
    active: enabled && availability.available,
    available: availability.available,
    reason: availability.available ? null : availability.reason,
  }
}
