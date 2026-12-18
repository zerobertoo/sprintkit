import type { BaseParticipantView } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'
import {
  announcementOf,
  type PresenceChange,
  type PresenceKind,
  presenceChanges,
} from '../lib/presence-changes.ts'

const ANNOUNCEMENT_MS = 3000

export function usePresenceAnnouncement(
  participants: readonly BaseParticipantView[],
  viewerId: string,
  announced: readonly PresenceKind[],
): PresenceChange | null {
  const previous = useRef<readonly BaseParticipantView[] | null>(null)
  // Kept apart from the effect below: every room update hands over a new list, and that must not cancel a running timer.
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [announcement, setAnnouncement] = useState<PresenceChange | null>(null)

  useEffect(() => {
    const latest = announcementOf(
      presenceChanges(previous.current, participants, viewerId),
      announced,
    )
    previous.current = participants
    if (!latest) return
    setAnnouncement(latest)
    if (clearTimer.current) clearTimeout(clearTimer.current)
    clearTimer.current = setTimeout(() => setAnnouncement(null), ANNOUNCEMENT_MS)
  }, [participants, viewerId, announced])

  useEffect(
    () => () => {
      if (clearTimer.current) clearTimeout(clearTimer.current)
    },
    [],
  )

  return announcement
}
