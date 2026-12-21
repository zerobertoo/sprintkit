import type { ThrowThrownEvent } from '@sprintkit/shared'
import { useCallback, useEffect, useState } from 'react'
import { socket } from '../lib/socket.ts'

interface PokerThrows {
  live: ThrowThrownEvent[]
  release: (eventId: string) => void
}

export function usePokerThrows(): PokerThrows {
  const [live, setLive] = useState<ThrowThrownEvent[]>([])

  useEffect(() => {
    function onThrown(event: ThrowThrownEvent) {
      setLive((current) => [...current, event])
    }
    socket.on('throw:thrown', onThrown)
    return () => {
      socket.off('throw:thrown', onThrown)
    }
  }, [])

  const release = useCallback(
    (eventId: string) => setLive((current) => current.filter((event) => event.id !== eventId)),
    [],
  )

  return { live, release }
}
