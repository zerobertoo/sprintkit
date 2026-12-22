import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import {
  createPovBudget,
  FRAME_RATE,
  type FrameRate,
  IDLE_FRAMES_PER_SECOND,
  POV_BUDGET_LEVEL,
} from '../../../../lib/table-pov/frame-policy.ts'
import { EFFECT_KIND, useEffectsStore } from '../../../../stores/effects-store.ts'

export interface MotionFlag {
  moving: boolean
}

/** Asks for the frames the stage needs by itself, and judges how fast the moving ones come. */
export function FrameDriver({
  rate,
  motion,
  onReduce,
}: {
  rate: FrameRate
  // Set by whatever moved in the last frame.
  motion: MotionFlag
  onReduce: () => void
}) {
  const invalidate = useThree((state) => state.invalidate)
  const canvas = useThree((state) => state.gl.domElement)
  const [budget] = useState(createPovBudget)

  // The tags are placed frame by frame, so anything that changes the page around them needs one.
  useEffect(() => invalidate())
  useEffect(() => {
    const stage = canvas.closest('[data-pov-stage]')
    const refresh = () => requestAnimationFrame(() => invalidate())
    stage?.addEventListener('click', refresh)
    stage?.addEventListener('keyup', refresh)
    return () => {
      stage?.removeEventListener('click', refresh)
      stage?.removeEventListener('keyup', refresh)
    }
  }, [canvas, invalidate])

  useEffect(() => {
    if (rate !== FRAME_RATE.idle) return
    const timer = setInterval(() => invalidate(), 1000 / IDLE_FRAMES_PER_SECOND)
    return () => clearInterval(timer)
  }, [rate, invalidate])

  // Negative, so it reads the flag before this frame sets it again, without taking over rendering.
  useFrame((_, deltaSeconds) => {
    const level = budget.record(deltaSeconds * 1000, motion.moving ? FRAME_RATE.full : rate)
    motion.moving = false
    if (level === POV_BUDGET_LEVEL.reduced) onReduce()
    if (level === POV_BUDGET_LEVEL.off) useEffectsStore.getState().trip(EFFECT_KIND.table3d)
  }, -1)

  return null
}
