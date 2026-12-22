import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, type PerspectiveCamera } from 'three'
import { headLook, povFov, povPose } from '../../../../lib/table-pov/camera.ts'
import { MAX_ANIMATION_STEP_SECONDS } from '../../../../lib/table-pov/frame-policy.ts'
import type { PovControls } from '../pov-controls.ts'
import type { MotionFlag } from './frame-driver.tsx'

const DAMPING = 8
const SETTLED = 0.0005

export function CameraRig({
  count,
  controls,
  calm,
  motion,
}: {
  count: number
  controls: PovControls
  calm: boolean
  motion: MotionFlag
}) {
  const invalidate = useThree((state) => state.invalidate)
  const current = useRef({ yaw: 0, pitch: 0, shiftX: 0, shiftY: 0 })
  const deliberate = useRef({ yaw: 0, pitch: 0 })
  // A calm scene renders on demand, so a turn of the head or a new seat has to ask for frames.
  useEffect(() => controls.subscribe(() => invalidate()), [controls, invalidate])
  useEffect(() => invalidate(), [count, invalidate])

  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera
    const { position, pitch } = povPose(count)
    const lean = calm ? { yaw: 0, pitch: 0, shiftX: 0, shiftY: 0 } : controls.parallax
    const target = {
      ...headLook(controls.look, lean),
      shiftX: lean.shiftX,
      shiftY: lean.shiftY,
    }
    const now = current.current
    let moving = false
    const step = Math.min(delta, MAX_ANIMATION_STEP_SECONDS)
    for (const axis of ['yaw', 'pitch', 'shiftX', 'shiftY'] as const) {
      now[axis] = calm ? target[axis] : MathUtils.damp(now[axis], target[axis], DAMPING, step)
      if (Math.abs(now[axis] - target[axis]) > SETTLED) moving = true
    }
    // The turn the viewer asked for, without the lean: the hand follows this one alone.
    const turn = deliberate.current
    for (const axis of ['yaw', 'pitch'] as const) {
      const goal = controls.look[axis]
      turn[axis] = calm ? goal : MathUtils.damp(turn[axis], goal, DAMPING, step)
      if (Math.abs(turn[axis] - goal) > SETTLED) moving = true
    }
    camera.userData.deliberateLook = turn
    camera.position.set(position[0] + now.shiftX, position[1] + now.shiftY, position[2])
    camera.rotation.set(pitch + now.pitch, now.yaw, 0, 'YXZ')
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
