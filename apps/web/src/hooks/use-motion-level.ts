import { useReducedMotion } from 'motion/react'
import { isCalmMotion, type MotionLevel, resolveMotionLevel } from '../lib/motion/motion-level.ts'
import { useMotionStore } from '../stores/motion-store.ts'

interface MotionLevelState {
  level: MotionLevel
  calm: boolean
  // True when calm comes only from the system setting, so the interface can say why.
  fromSystem: boolean
}

export function useMotionLevel(): MotionLevelState {
  const choice = useMotionStore((state) => state.choice)
  const systemReduced = useReducedMotion() === true
  const level = resolveMotionLevel(choice, systemReduced)
  const calm = isCalmMotion(level)
  return { level, calm, fromSystem: calm && choice === null }
}
