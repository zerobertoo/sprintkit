import { describe, expect, it, vi } from 'vitest'
import { createGpuCache, disposeGpuCaches } from './gpu-cache.ts'

describe('createGpuCache', () => {
  it('builds each resource once', () => {
    const cache = createGpuCache<{ dispose: () => void }>()
    const build = vi.fn(() => ({ dispose: () => {} }))
    expect(cache.get('a', build)).toBe(cache.get('a', build))
    expect(build).toHaveBeenCalledTimes(1)
  })

  it('frees the GPU copies of every cache and keeps the resources for the next stage', () => {
    const dispose = vi.fn()
    const cache = createGpuCache<{ dispose: () => void }>()
    const resource = cache.get('a', () => ({ dispose }))
    disposeGpuCaches()
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(cache.peek('a')).toBe(resource)
  })
})
