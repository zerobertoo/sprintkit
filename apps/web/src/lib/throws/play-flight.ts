import type { FlightFrame } from './flight.ts'

// A hidden tab can hold back the finish event, so the flight ends by itself a little after its time.
const WATCHDOG_GRACE_MS = 1000

const rounded = (value: number) => String(Math.round(value * 10_000) / 10_000)

/** Only `transform` and `opacity` change, so the browser can run the flight on the compositor. */
export function toKeyframes(frames: readonly FlightFrame[]): Keyframe[] {
  return frames.map(({ offset, x, y, rotate, scale, scaleY, opacity }) => ({
    offset,
    transform: `translate3d(${rounded(x)}px, ${rounded(y)}px, 0) rotate(${rounded(rotate)}deg) scale(${rounded(scale)}, ${rounded(scale * scaleY)})`,
    opacity,
  }))
}

/**
 * Plays the frames once and calls `onEnd` exactly once when the flight finishes or the browser
 * cancels it. The returned function stops the flight without calling `onEnd`.
 */
export function playFlight(
  element: Element,
  frames: readonly FlightFrame[],
  durationMs: number,
  onEnd: () => void,
): () => void {
  const animation = element.animate(toKeyframes(frames), {
    duration: durationMs,
    easing: 'linear',
    fill: 'forwards',
  })
  let ended = false
  let watchdog: ReturnType<typeof setTimeout> | undefined

  const end = () => {
    if (ended) return
    ended = true
    clearTimeout(watchdog)
    onEnd()
  }
  animation.onfinish = end
  animation.oncancel = end
  watchdog = setTimeout(() => animation.cancel(), durationMs + WATCHDOG_GRACE_MS)

  return () => {
    if (ended) return
    ended = true
    clearTimeout(watchdog)
    animation.cancel()
  }
}
