import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BURST_IDLE_MS, createBurstLauncher } from './throw-confetti.ts'

function setup() {
  const instances: Array<ReturnType<typeof makeInstance>> = []
  const canvases: Array<{ remove: ReturnType<typeof vi.fn> }> = []
  const makeInstance = () => Object.assign(vi.fn(), { reset: vi.fn() })
  const load = vi.fn(() => Promise.resolve({ default: {} as never }))
  const launcher = createBurstLauncher({
    load,
    createCanvas: () => {
      const canvas = { remove: vi.fn() }
      canvases.push(canvas)
      return canvas as unknown as HTMLCanvasElement
    },
    createInstance: () => {
      const instance = makeInstance()
      instances.push(instance)
      return instance as never
    },
  })
  return { launcher, load, instances, canvases }
}

describe('createBurstLauncher', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('loads the library once however many times it is asked', async () => {
    const { launcher, load } = setup()
    await Promise.all([launcher.preload(), launcher.preload()])
    launcher.fire({ particleCount: 5 })
    await vi.advanceTimersByTimeAsync(0)
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('waits for the library when a burst comes before it has loaded', async () => {
    const { launcher, instances } = setup()
    launcher.fire({ particleCount: 5 })
    expect(instances).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(0)
    expect(instances).toHaveLength(1)
    expect(instances[0]).toHaveBeenCalledWith({ particleCount: 5 })
  })

  it('reuses the canvas for bursts that follow each other', async () => {
    const { launcher, instances, canvases } = setup()
    await launcher.preload()
    launcher.fire({ particleCount: 1 })
    await vi.advanceTimersByTimeAsync(BURST_IDLE_MS - 1)
    launcher.fire({ particleCount: 2 })
    expect(canvases).toHaveLength(1)
    expect(instances[0]).toHaveBeenCalledTimes(2)
  })

  it('removes the canvas once it has been idle, and makes a new one for the next burst', async () => {
    const { launcher, instances, canvases } = setup()
    await launcher.preload()
    launcher.fire({ particleCount: 1 })
    await vi.advanceTimersByTimeAsync(BURST_IDLE_MS)
    expect(canvases[0]?.remove).toHaveBeenCalledTimes(1)
    expect(instances[0]?.reset).toHaveBeenCalledTimes(1)
    launcher.fire({ particleCount: 2 })
    expect(canvases).toHaveLength(2)
  })

  it('does not remove the canvas while a later burst keeps it busy', async () => {
    const { launcher, canvases } = setup()
    await launcher.preload()
    launcher.fire({ particleCount: 1 })
    await vi.advanceTimersByTimeAsync(BURST_IDLE_MS - 100)
    launcher.fire({ particleCount: 2 })
    await vi.advanceTimersByTimeAsync(BURST_IDLE_MS - 100)
    expect(canvases[0]?.remove).not.toHaveBeenCalled()
  })
})
