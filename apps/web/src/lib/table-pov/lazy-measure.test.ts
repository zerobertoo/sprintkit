import { describe, expect, it, vi } from 'vitest'
import { createLazyMeasure } from './lazy-measure.ts'

describe('createLazyMeasure', () => {
  it('measures only after something changed, however many frames ask', () => {
    const measure = vi.fn(() => 1)
    const lazy = createLazyMeasure(measure)
    lazy.read()
    lazy.read()
    expect(measure).toHaveBeenCalledTimes(1)
    lazy.invalidate()
    lazy.read()
    expect(measure).toHaveBeenCalledTimes(2)
  })
})
