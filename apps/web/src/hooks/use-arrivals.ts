import type { BaseParticipantView } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'
import { ARRIVAL_PRESENCE_KINDS, presenceChanges, settleReturns } from '../lib/presence-changes.ts'

const ARRIVAL_MS = 1200
const NOBODY: ReadonlySet<string> = new Set()

// Who just arrived or came back, for a moment, so their seat can wave once.
export function useArrivals(
  participants: readonly BaseParticipantView[],
  viewerId: string,
): ReadonlySet<string> {
  const previous = useRef<readonly BaseParticipantView[] | null>(null)
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const droppedAt = useRef(new Map<string, number>())
  const [arrivals, setArrivals] = useState<ReadonlySet<string>>(NOBODY)

  useEffect(() => {
    const arrived = settleReturns(
      presenceChanges(previous.current, participants, viewerId),
      droppedAt.current,
      Date.now(),
    )
      .filter(({ kind }) => ARRIVAL_PRESENCE_KINDS.includes(kind))
      .map(({ id }) => id)
    previous.current = participants
    if (arrived.length === 0) return
    setArrivals(new Set(arrived))
    if (clearTimer.current) clearTimeout(clearTimer.current)
    clearTimer.current = setTimeout(() => setArrivals(NOBODY), ARRIVAL_MS)
  }, [participants, viewerId])

  useEffect(
    () => () => {
      if (clearTimer.current) clearTimeout(clearTimer.current)
    },
    [],
  )

  return arrivals
}
