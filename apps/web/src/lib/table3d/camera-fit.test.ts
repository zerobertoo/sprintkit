import { describe, expect, it } from 'vitest'
import { fitCameraDistance } from './camera-fit.ts'

const baseInput = { fovDegrees: 40, halfWidth: 6, halfDepth: 4 }

function visibleHalfWidth(distance: number, aspect: number, fovDegrees: number): number {
  const verticalHalfAngle = (fovDegrees * Math.PI) / 360
  return distance * Math.tan(verticalHalfAngle) * aspect
}

describe('fitCameraDistance', () => {
  it('backs the camera away further on a narrow viewport', () => {
    const narrow = fitCameraDistance({ ...baseInput, aspect: 0.5 })
    const wide = fitCameraDistance({ ...baseInput, aspect: 2 })
    expect(narrow).toBeGreaterThan(wide)
  })

  it('keeps the half width inside the view at both aspects', () => {
    for (const aspect of [0.5, 2]) {
      const distance = fitCameraDistance({ ...baseInput, aspect })
      expect(visibleHalfWidth(distance, aspect, baseInput.fovDegrees)).toBeGreaterThanOrEqual(
        baseInput.halfWidth - 1e-9,
      )
    }
  })

  it('keeps the half depth inside the view', () => {
    const aspect = 2
    const distance = fitCameraDistance({ ...baseInput, aspect })
    const visibleHalfHeight = distance * Math.tan((baseInput.fovDegrees * Math.PI) / 360)
    expect(visibleHalfHeight).toBeGreaterThanOrEqual(baseInput.halfDepth - 1e-9)
  })
})
