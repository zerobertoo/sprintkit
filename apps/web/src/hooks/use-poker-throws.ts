import type { ThrowThrownEvent } from '@sprintkit/shared'
import { useCallback, useEffect, useState } from 'react'
import { socket } from '../lib/socket.ts'

interface PokerThrows {
  live: ThrowThrownEvent[]
  release: (eventId: string) => void
}

/** When it stops accepting, what is already in the air still plays out. */
export function usePokerThrows(accepting: boolean): PokerThrows {
  const [live, setLive] = useState<ThrowThrownEvent[]>([])

  useEffect(() => {
    if (!accepting) return
    function onThrown(event: ThrowThrownEvent) {
      setLive((current) => [...current, event])
    }
    socket.on('throw:thrown', onThrown)
    return () => {
      socket.off('throw:thrown', onThrown)
    }
  }, [accepting])

  const release = useCallback(
    (eventId: string) => setLive((current) => current.filter((event) => event.id !== eventId)),
    [],
  )

  return { live, release }
}
