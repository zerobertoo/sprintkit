import type { Camera, Vector3 } from 'three'
import type { ProjectedPoint } from './projected-bounds.ts'

/** Where a world point is drawn on the stage, in pixels. Writes over the given vector. */
export function projectToStage(
  world: Vector3,
  camera: Camera,
  size: { width: number; height: number },
): ProjectedPoint {
  const view = world.applyMatrix4(camera.matrixWorldInverse)
  const behind = view.z > 0
  const screen = view.applyMatrix4(camera.projectionMatrix)
  return {
    behind,
    x: ((screen.x + 1) / 2) * size.width,
    y: ((1 - screen.y) / 2) * size.height,
  }
}
