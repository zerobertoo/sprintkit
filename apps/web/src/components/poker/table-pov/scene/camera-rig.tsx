import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, type PerspectiveCamera } from 'three'
import { povFov, povPose } from '../../../../lib/table-pov/camera.ts'
import { MAX_ANIMATION_STEP_SECONDS } from '../../../../lib/table-pov/frame-policy.ts'
import { flinchAt, isFlinching, latestElapsed } from '../../../../lib/table-pov/throw-motion.ts'
import type { PovControls } from '../pov-controls.ts'
import type { MotionFlag } from './frame-driver.tsx'

const DAMPING = 8
const SETTLED = 0.0005

export function CameraRig({
  count,
  controls,
  calm,
  motion,
  hitsAt,
}: {
  count: number
  controls: PovControls
  calm: boolean
  motion: MotionFlag
  hitsAt: readonly number[]
}) {
  const invalidate = useThree((state) => state.invalidate)
  const current = useRef({ yaw: 0, pitch: 0 })
  // A calm scene renders on demand, so a turn of the head or a new seat has to ask for frames.
  useEffect(() => controls.subscribe(() => invalidate()), [controls, invalidate])
  useEffect(() => invalidate(), [count, invalidate])

  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera
    const { position, pitch } = povPose(count)
    const now = current.current
    let moving = false
    const step = Math.min(delta, MAX_ANIMATION_STEP_SECONDS)
    for (const axis of ['yaw', 'pitch'] as const) {
      const goal = controls.look[axis]
      now[axis] = calm ? goal : MathUtils.damp(now[axis], goal, DAMPING, step)
      if (Math.abs(now[axis] - goal) > SETTLED) moving = true
    }
    // The hand reads the turn from here to stay with the body while the head moves.
    camera.userData.look = now
    camera.position.set(...position)
    const sinceHit = latestElapsed(hitsAt, performance.now())
    const flinch = flinchAt(sinceHit)
    camera.rotation.set(pitch + now.pitch + flinch * 0.02, now.yaw, flinch * 0.025, 'YXZ')
    if (isFlinching(sinceHit)) moving = true
    else if (hitsAt.length > 0) state.invalidate()
    const fov = povFov(count, state.size.width / state.size.height)
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (moving) {
      motion.moving = true
      state.invalidate()
    }
  })
  return null
}
