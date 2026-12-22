import { describe, expect, it } from 'vitest'
import { coverCrop } from './cover-crop.ts'

describe('coverCrop', () => {
  it('cuts the sides of a wider source', () => {
    expect(coverCrop(200, 100, 100, 100)).toEqual({ x: 50, y: 0, width: 100, height: 100 })
  })

  it('cuts the top and bottom of a taller source', () => {
    expect(coverCrop(100, 200, 100, 100)).toEqual({ x: 0, y: 50, width: 100, height: 100 })
  })
})
