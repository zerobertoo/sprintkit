import type { PixelPoint } from '../throws/flight.ts'

/** Projects a world point to canvas pixels; `viewProjection` is a column-major 4x4 matrix, as three.js stores it. */
export function worldToScreen(
  point: { x: number; y: number; z: number },
  viewProjection: readonly number[],
  size: { width: number; height: number },
): PixelPoint {
  const element = (index: number) => viewProjection[index] ?? 0
  const clipX = element(0) * point.x + element(4) * point.y + element(8) * point.z + element(12)
  const clipY = element(1) * point.x + element(5) * point.y + element(9) * point.z + element(13)
  const clipW = element(3) * point.x + element(7) * point.y + element(11) * point.z + element(15)
  return {
    x: ((clipX / clipW + 1) / 2) * size.width,
    y: ((1 - clipY / clipW) / 2) * size.height,
  }
}
