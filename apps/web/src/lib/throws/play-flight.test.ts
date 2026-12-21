import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildFadeFrames, buildFlightFrames, type FlightFrame } from './flight.ts'
import { playFlight, toKeyframes } from './play-flight.ts'

const VIEWPORT = { width: 1280, height: 800 }

interface FakeAnimation {
  onfinish: (() => void) | null
  oncancel: (() => void) | null
  cancel: () => void
}

function fakeElement() {
  const animation: FakeAnimation = {
    onfinish: null,
    oncancel: null,
    cancel: vi.fn(() => animation.oncancel?.()),
  }
  const animate = vi.fn((_keyframes: Keyframe[], _options: KeyframeAnimationOptions) => animation)
  return { element: { animate } as unknown as Element, animation, animate }
}

describe('toKeyframes', () => {
  const frames: FlightFrame[] = buildFlightFrames(
    'tomato',
    { x: 640, y: 800 },
    { x: 640, y: 320 },
    VIEWPORT,
  )
  const keyframes = toKeyframes(frames)

  it('makes one keyframe per frame and keeps the offsets', () => {
    expect(keyframes).toHaveLength(frames.length)
    expect(keyframes.map((keyframe) => keyframe.offset)).toEqual(frames.map(({ offset }) => offset))
  })

  it('moves the sprite with transform and opacity only', () => {
    for (const keyframe of keyframes) {
      expect(Object.keys(keyframe).sort()).toEqual(['offset', 'opacity', 'transform'])
      expect(String(keyframe.transform)).toMatch(
        /^translate3d\(.+px, .+px, 0\) rotate\(.+deg\) scale\(.+, .+\)$/,
      )
    }
  })

  it('composes the vertical flattening of a tomato into the scale', () => {
    expect(String(keyframes.at(-1)?.transform)).toContain('scale(1.9, 1.045)')
  })
})

describe('buildFadeFrames', () => {
  it('stays at the target and only changes opacity', () => {
    const frames = buildFadeFrames({ x: 300, y: 200 })
    expect(frames.map(({ x, y }) => [x, y])).toEqual(frames.map(() => [300, 200]))
    expect(frames.map(({ opacity }) => opacity)).toEqual([0, 1, 1, 0])
    expect(frames[0]?.offset).toBe(0)
    expect(frames.at(-1)?.offset).toBe(1)
  })
})

describe('playFlight', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const frames = buildFlightFrames('paper-ball', { x: 0, y: 800 }, { x: 640, y: 320 }, VIEWPORT)

  it('plays the keyframes once, linearly, and holds the last one', () => {
    const { element, animate } = fakeElement()
    playFlight(element, frames, 900, () => {})
    expect(animate).toHaveBeenCalledTimes(1)
    const [keyframes, options] = animate.mock.calls[0] ?? []
    expect(keyframes).toHaveLength(frames.length)
    expect(options).toMatchObject({ duration: 900, easing: 'linear', fill: 'forwards' })
  })

  it('reports the end exactly once when it finishes', () => {
    const { element, animation } = fakeElement()
    const onEnd = vi.fn()
    playFlight(element, frames, 900, onEnd)
    animation.onfinish?.()
    animation.onfinish?.()
    vi.advanceTimersByTime(10_000)
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('reports the end when the browser cancels it', () => {
    const { element, animation } = fakeElement()
    const onEnd = vi.fn()
    playFlight(element, frames, 900, onEnd)
    animation.oncancel?.()
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('ends by itself when a hidden tab never delivers the finish event', () => {
    const { element, animation } = fakeElement()
    const onEnd = vi.fn()
    playFlight(element, frames, 900, onEnd)
    vi.advanceTimersByTime(900 + 1000)
    expect(animation.cancel).toHaveBeenCalledTimes(1)
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('stops quietly when the caller cancels, without reporting an end', () => {
    const { element, animation } = fakeElement()
    const onEnd = vi.fn()
    const cancel = playFlight(element, frames, 900, onEnd)
    cancel()
    vi.advanceTimersByTime(10_000)
    expect(animation.cancel).toHaveBeenCalledTimes(1)
    expect(onEnd).not.toHaveBeenCalled()
  })
})
