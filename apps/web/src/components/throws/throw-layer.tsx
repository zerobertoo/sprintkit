import type { RetroThrownEvent } from '@sprintkit/shared'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { preloadThrowConfetti } from '../../lib/effects/throw-confetti.ts'
import { idsToReleaseWhenSilenced } from '../../lib/throws/feedback.ts'
import { showsThrows, type ThrowPlayback } from '../../lib/throws/motion-preference.ts'
import { admitThrow, releaseThrow } from '../../lib/throws/queue.ts'
import { ThrowSprite } from './throw-sprite.tsx'

interface ThrowLayerProps {
  events: RetroThrownEvent[]
  playback: ThrowPlayback
  onDone: (eventId: string) => void
  onLanded?: (event: RetroThrownEvent) => void
}

// Covers the viewport without catching clicks. Throws only exist here while they play: nothing is kept afterwards.
export function ThrowLayer({ events, playback, onDone, onLanded }: ThrowLayerProps) {
  const copy = useCopy()
  const [playing, setPlaying] = useState<RetroThrownEvent[]>([])
  const [announcement, setAnnouncement] = useState('')
  const activeIds = useRef<string[]>([])
  const handled = useRef(new Set<string>())

  useEffect(() => {
    preloadThrowConfetti()
  }, [])

  useEffect(() => {
    for (const event of events) {
      if (handled.current.has(event.id)) continue
      handled.current.add(event.id)
      if (!showsThrows(playback)) {
        onDone(event.id)
        continue
      }
      const outcome = admitThrow(activeIds.current, event.id)
      activeIds.current = outcome.active
      if (!outcome.admitted) {
        onDone(event.id)
        continue
      }
      setPlaying((current) => [...current, event])
      // Only a named throw says who sent it; an anonymous one is not announced at all.
      if (event.authorName) {
        setAnnouncement(
          copy.retro.throwAnnouncement(event.authorName, copy.retro.throwNames[event.kind]),
        )
      }
    }
  }, [events, playback, onDone, copy])

  useEffect(() => {
    const toRelease = idsToReleaseWhenSilenced(playing, playback)
    if (toRelease.length === 0) return
    activeIds.current = []
    setPlaying([])
    for (const id of toRelease) onDone(id)
  }, [playing, playback, onDone])

  const finish = useCallback(
    (event: RetroThrownEvent) => {
      activeIds.current = releaseThrow(activeIds.current, event.id)
      setPlaying((current) => current.filter(({ id }) => id !== event.id))
      onLanded?.(event)
      onDone(event.id)
    },
    [onDone, onLanded],
  )

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
        style={{ contain: 'layout paint' }}
      >
        {showsThrows(playback) &&
          playing.map((event) => (
            <ThrowSprite
              key={event.id}
              event={event}
              playback={playback}
              onFinished={() => finish(event)}
            />
          ))}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </>
  )
}
