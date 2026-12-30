import type { RetroThrownEvent } from '@sprintkit/shared'
import { useCallback, useEffect, useState } from 'react'
import { socket } from '../lib/socket.ts'

// Throws live only in memory: nothing is kept after the animation or replayed.
export function useRetroThrows(): { events: RetroThrownEvent[]; dismiss: (id: string) => void } {
  const [events, setEvents] = useState<RetroThrownEvent[]>([])

  useEffect(() => {
    const onThrown = (event: RetroThrownEvent) => setEvents((current) => [...current, event])
    socket.on('retro:thrown', onThrown)
    return () => {
      socket.off('retro:thrown', onThrown)
    }
  }, [])

  const dismiss = useCallback(
    (id: string) => setEvents((current) => current.filter((event) => event.id !== id)),
    [],
  )
  return { events, dismiss }
}
