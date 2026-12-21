import { useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { hasWebglSupport } from '../lib/effects/render-capability.ts'
import { resolveTable3dState } from '../lib/table3d/availability.ts'
import { EFFECT_KIND, useEffectsStore } from '../stores/effects-store.ts'
import { useMotionStore } from '../stores/motion-store.ts'
import { useTable3dStore } from '../stores/table3d-store.ts'
import { useNarrowScreen } from './use-narrow-screen.ts'

export function useTable3d(seatCount: number) {
  const [webgl] = useState(hasWebglSupport)
  const narrow = useNarrowScreen()
  const systemReducedMotion = useReducedMotion() === true
  const motionChoice = useMotionStore((state) => state.choice)
  const budgetTripped = useEffectsStore((state) => state.trippedEffects[EFFECT_KIND.table3d])
  const enabled = useTable3dStore((state) => state.enabled)
  return resolveTable3dState({
    enabled,
    webgl,
    narrow,
    seatCount,
    systemReducedMotion,
    motionChoice,
    budgetTripped,
  })
}
