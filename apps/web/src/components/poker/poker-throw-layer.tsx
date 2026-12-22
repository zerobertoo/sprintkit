import {
  type RetroThrownEvent,
  THROW_AIM,
  type ThrowAim,
  type ThrowThrownEvent,
} from '@sprintkit/shared'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { usePokerThrows } from '../../hooks/use-poker-throws.ts'
import { useThrowPlayback } from '../../hooks/use-throw-playback.ts'
import type { PixelPoint } from '../../lib/throws/flight.ts'
import { THROW_PLAYBACK } from '../../lib/throws/motion-preference.ts'
import { describeThrowAnnouncement, THROW_ANNOUNCEMENT } from '../../lib/throws/poker-throws.ts'
import { type LandingLookup, resolveLanding } from '../../lib/throws/resolve-landing.ts'
import { ThrowLayer } from '../throws/throw-layer.tsx'

const WOBBLE_DURATION_MS = 300
const WOBBLE_KEYFRAMES: Keyframe[] = [
  { transform: 'translateX(0) rotate(0deg)' },
  { transform: 'translateX(-4px) rotate(-6deg)', offset: 0.25 },
  { transform: 'translateX(4px) rotate(6deg)', offset: 0.55 },
  { transform: 'translateX(-2px) rotate(-3deg)', offset: 0.8 },
  { transform: 'translateX(0) rotate(0deg)' },
]

const SEAT_SELECTOR = '[data-participant-id]'
const TABLE_SELECTOR = '[data-throw-table]'

function seatElementOf(participantId: string): Element | null {
  return (
    Array.from(document.querySelectorAll(SEAT_SELECTOR)).find(
      (element) => element.getAttribute('data-participant-id') === participantId,
    ) ?? null
  )
}

function centerOfElement(element: Element): PixelPoint {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

// Read once at launch, never per frame, so a throw costs a few layout reads and no more.
function readLandingLookup(): LandingLookup {
  // A hidden table measures as an empty box in the corner of the screen.
  const tableBox = document.querySelector(TABLE_SELECTOR)?.getBoundingClientRect()
  return {
    seatCenter: (participantId) => {
      const seat = seatElementOf(participantId)
      return seat ? centerOfElement(seat) : null
    },
    seatCenters: Array.from(document.querySelectorAll(SEAT_SELECTOR)).map(centerOfElement),
    tableBox: tableBox && tableBox.width > 0 ? tableBox : null,
    viewport: { width: window.innerWidth, height: window.innerHeight },
  }
}

interface Flight {
  event: RetroThrownEvent
  aim: ThrowAim
}

function toFlight(thrown: ThrowThrownEvent): Flight {
  const lookup = readLandingLookup()
  const { from, to } = resolveLanding(thrown.aim, lookup, Math.random)
  const { width, height } = lookup.viewport
  return {
    aim: thrown.aim,
    event: {
      id: thrown.id,
      kind: thrown.kind,
      authorName: thrown.authorName,
      from: { x: from.x / width, y: from.y / height },
      to: { x: to.x / width, y: to.y / height },
    },
  }
}

export function PokerThrowLayer({ viewerId }: { viewerId: string }) {
  const copy = useCopy()
  const [toYou, setToYou] = useState('')
  const { calm } = useMotionLevel()
  const { playback } = useThrowPlayback({ calm })
  const { live, release } = usePokerThrows()
  const flights = useRef(new Map<string, Flight>())
  const announced = useRef(new Set<string>())

  useEffect(() => {
    for (const thrown of live) {
      if (announced.current.has(thrown.id)) continue
      announced.current.add(thrown.id)
      if (describeThrowAnnouncement(thrown, viewerId).kind === THROW_ANNOUNCEMENT.toYou) {
        setToYou(copy.throws.toYou(copy.throws.names[thrown.kind]))
      }
    }
  }, [live, viewerId, copy])

  // Resolved once per throw, the first time it is seen: a re-render must not move where it lands.
  const events = useMemo(
    () =>
      live.map((thrown) => {
        const known = flights.current.get(thrown.id)
        if (known) return known.event
        const flight = toFlight(thrown)
        flights.current.set(thrown.id, flight)
        return flight.event
      }),
    [live],
  )

  const handleLanded = useCallback(
    (event: RetroThrownEvent) => {
      const flight = flights.current.get(event.id)
      if (!flight || flight.aim.type !== THROW_AIM.seat || playback !== THROW_PLAYBACK.full) return
      seatElementOf(flight.aim.participantId)?.animate(WOBBLE_KEYFRAMES, {
        duration: WOBBLE_DURATION_MS,
      })
    },
    [playback],
  )

  const handleDone = useCallback(
    (eventId: string) => {
      flights.current.delete(eventId)
      release(eventId)
    },
    [release],
  )

  return (
    <>
      <ThrowLayer events={events} playback={playback} onDone={handleDone} onLanded={handleLanded} />
      <p className="sr-only" role="status" aria-live="polite">
        {toYou}
      </p>
    </>
  )
}
