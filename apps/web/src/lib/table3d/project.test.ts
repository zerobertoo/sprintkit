import { Matrix4, PerspectiveCamera, Vector3, Vector4 } from 'three'
import { describe, expect, it } from 'vitest'
import { worldToScreen } from './project.ts'

const identityMatrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
const canvasSize = { width: 800, height: 600 }

function tiltedCamera(): PerspectiveCamera {
  const camera = new PerspectiveCamera(35, canvasSize.width / canvasSize.height, 0.1, 100)
  camera.position.set(0, 9, 8)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return camera
}

function viewProjectionOf(camera: PerspectiveCamera): number[] {
  return new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements
}

describe('worldToScreen', () => {
  it('maps the origin to the canvas centre with an identity view-projection', () => {
    const pixel = worldToScreen({ x: 0, y: 0, z: 0 }, identityMatrix, canvasSize)
    expect(pixel?.x).toBeCloseTo(400)
    expect(pixel?.y).toBeCloseTo(300)
  })

  it('flips the vertical axis so a higher point lands nearer the top', () => {
    const higher = worldToScreen({ x: 0, y: 0.5, z: 0 }, identityMatrix, canvasSize)
    expect(higher?.y).toBeCloseTo(150)
  })

  it('maps positive x to the right of the centre', () => {
    const right = worldToScreen({ x: 1, y: 0, z: 0 }, identityMatrix, canvasSize)
    expect(right?.x).toBeCloseTo(800)
  })

  it('matches three.js projection through a real perspective camera', () => {
    const camera = tiltedCamera()
    const matrix = viewProjectionOf(camera)
    for (const point of [
      { x: 5.2, y: 0, z: 0 },
      { x: -3, y: 0, z: 2.5 },
      { x: 1, y: 0.4, z: -3.1 },
    ]) {
      const expected = new Vector3(point.x, point.y, point.z).project(camera)
      const pixel = worldToScreen(point, matrix, canvasSize)
      // Far from w = 1, so dropping the perspective divide would move these points.
      const clipW = new Vector4(point.x, point.y, point.z, 1).applyMatrix4(
        new Matrix4().fromArray(matrix),
      ).w
      expect(clipW).toBeGreaterThan(2)
      expect(pixel?.x).toBeCloseTo(((expected.x + 1) / 2) * canvasSize.width, 6)
      expect(pixel?.y).toBeCloseTo(((1 - expected.y) / 2) * canvasSize.height, 6)
    }
  })

  it('draws the nearer of two equal gaps wider, as perspective does', () => {
    const matrix = viewProjectionOf(tiltedCamera())
    const nearLeft = worldToScreen({ x: -1, y: 0, z: 3 }, matrix, canvasSize)
    const nearRight = worldToScreen({ x: 1, y: 0, z: 3 }, matrix, canvasSize)
    const farLeft = worldToScreen({ x: -1, y: 0, z: -3 }, matrix, canvasSize)
    const farRight = worldToScreen({ x: 1, y: 0, z: -3 }, matrix, canvasSize)
    if (!nearLeft || !nearRight || !farLeft || !farRight) throw new Error('expected visible points')
    expect(nearRight.x - nearLeft.x).toBeGreaterThan(farRight.x - farLeft.x)
  })

  it('returns null for a point on or behind the camera plane instead of a mirrored pixel', () => {
    const camera = tiltedCamera()
    const matrix = viewProjectionOf(camera)
    const behind = camera.position.clone().add(new Vector3(0, 2, 3))
    expect(worldToScreen(behind, matrix, canvasSize)).toBeNull()
    expect(worldToScreen(camera.position, matrix, canvasSize)).toBeNull()
  })
})
