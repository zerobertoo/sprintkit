import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { useMotionLevel } from '../hooks/use-motion-level.ts'
import { motionConfigSettingOf } from '../lib/motion/motion-level.ts'

export function MotionLevelConfig({ children }: { children: ReactNode }) {
  const { level } = useMotionLevel()
  return <MotionConfig reducedMotion={motionConfigSettingOf(level)}>{children}</MotionConfig>
}
