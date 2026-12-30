import type { RetroThrownEvent } from '@sprintkit/shared'
import { useEffect, useRef } from 'react'
import { fireThrowBurst } from '../../lib/effects/throw-confetti.ts'
import {
  buildFadeFrames,
  buildFlightFrames,
  isFlightMirrored,
  type PixelPoint,
  type Viewport,
} from '../../lib/throws/flight.ts'
import { THROW_PLAYBACK, type VisibleThrowPlayback } from '../../lib/throws/motion-preference.ts'
import { playFlight } from '../../lib/throws/play-flight.ts'
import { THROW_PROFILES } from '../../lib/throws/profiles.ts'
import { ThrowIcon } from './throw-icons.tsx'

const FADE_DURATION_MS = 1200

interface ThrowSpriteProps {
  event: RetroThrownEvent
  playback: VisibleThrowPlayback
  onFinished: () => void
}

function toPixels(point: { x: number; y: number }, viewport: Viewport): PixelPoint {
  return { x: point.x * viewport.width, y: point.y * viewport.height }
}

export function ThrowSprite({ event, playback, onFinished }: ThrowSpriteProps) {
  const { kind, from, to, authorName } = event
  const spriteRef = useRef<HTMLDivElement>(null)
  // A ref, so a re-render of the layer never restarts the flight.
  const finishedRef = useRef(onFinished)
  useEffect(() => {
    finishedRef.current = onFinished
  }, [onFinished])

  useEffect(() => {
    const sprite = spriteRef.current
    if (!sprite) return
    const viewport = { width: window.innerWidth, height: window.innerHeight }
    const fades = playback === THROW_PLAYBACK.fade
    const profile = THROW_PROFILES[kind]
    const frames = fades
      ? buildFadeFrames(toPixels(to, viewport))
      : buildFlightFrames(kind, toPixels(from, viewport), toPixels(to, viewport), viewport)
    const durationMs = fades ? FADE_DURATION_MS : profile.travelSeconds * 1000

    sprite.style.willChange = 'transform'
    const stop = playFlight(sprite, frames, durationMs, () => {
      sprite.style.willChange = ''
      if (!fades) fireThrowBurst(kind, to)
      finishedRef.current()
    })
    return stop
  }, [kind, from, to, playback])

  const mirrored = playback !== THROW_PLAYBACK.fade && isFlightMirrored(kind, from, to)

  return (
    <div ref={spriteRef} className="absolute top-0 left-0 -mt-6 -ml-6 size-12 opacity-0">
      <ThrowIcon kind={kind} className={mirrored ? 'size-12 -scale-x-100' : 'size-12'} />
      {authorName && (
        <span className="absolute top-full left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm bg-surface px-1.5 py-0.5 font-mono text-xs text-foreground shadow-small-card">
          {authorName}
        </span>
      )}
    </div>
  )
}
