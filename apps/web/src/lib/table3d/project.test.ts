import { describe, expect, it } from 'vitest'
import { worldToScreen } from './project.ts'

const identityMatrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
const canvasSize = { width: 800, height: 600 }

describe('worldToScreen', () => {
  it('maps the origin to the canvas centre with an identity view-projection', () => {
    const pixel = worldToScreen({ x: 0, y: 0, z: 0 }, identityMatrix, canvasSize)
    expect(pixel.x).toBeCloseTo(400)
    expect(pixel.y).toBeCloseTo(300)
  })

  it('flips the vertical axis so a higher point lands nearer the top', () => {
    const higher = worldToScreen({ x: 0, y: 0.5, z: 0 }, identityMatrix, canvasSize)
    expect(higher.y).toBeCloseTo(150)
  })

  it('maps positive x to the right of the centre', () => {
    const right = worldToScreen({ x: 1, y: 0, z: 0 }, identityMatrix, canvasSize)
    expect(right.x).toBeCloseTo(800)
  })
})
