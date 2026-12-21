import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, type PerspectiveCamera } from 'three'
import { povFov, povPose } from '../../../../lib/table-pov/camera.ts'
import type { PovControls } from '../pov-controls.ts'

const DAMPING = 8
const SETTLED = 0.0005

export function CameraRig({
  count,
  controls,
  calm,
}: {
  count: number
  controls: PovControls
  calm: boolean
}) {
  const invalidate = useThree((state) => state.invalidate)
  const current = useRef({ yaw: 0, pitch: 0, shiftX: 0, shiftY: 0 })
  // A calm or idle scene renders on demand, so a turn of the head has to ask for frames.
  useEffect(() => controls.subscribe(() => invalidate()), [controls, invalidate])

  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera
    const { position, pitch } = povPose(count)
    const lean = calm ? { yaw: 0, pitch: 0, shiftX: 0, shiftY: 0 } : controls.parallax
    const target = {
      yaw: controls.look.yaw + lean.yaw,
      pitch: controls.look.pitch + lean.pitch,
      shiftX: lean.shiftX,
      shiftY: lean.shiftY,
    }
    const now = current.current
    let moving = false
    for (const axis of ['yaw', 'pitch', 'shiftX', 'shiftY'] as const) {
      now[axis] = calm ? target[axis] : MathUtils.damp(now[axis], target[axis], DAMPING, delta)
      if (Math.abs(now[axis] - target[axis]) > SETTLED) moving = true
    }
    camera.position.set(position[0] + now.shiftX, position[1] + now.shiftY, position[2])
    camera.rotation.set(pitch + now.pitch, now.yaw, 0, 'YXZ')
    const fov = povFov(count, state.size.width / state.size.height)
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (moving) state.invalidate()
  })
  return null
}
