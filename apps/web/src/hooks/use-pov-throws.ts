import type { ThrowThrownEvent } from '@sprintkit/shared'
import { useCallback, useEffect, useState } from 'react'
import { socket } from '../lib/socket.ts'
import { admitThrow } from '../lib/throws/queue.ts'

export interface PovThrow {
  event: ThrowThrownEvent
  // performance.now() when it arrived, which every part of the animation counts from.
  startedAt: number
}

/** Throws being played in the 3D room. While inactive they are dropped, never saved for later. */
export function usePovThrows(active: boolean) {
  const [flights, setFlights] = useState<PovThrow[]>([])

  useEffect(() => {
    if (!active) return
    function onThrown(event: ThrowThrownEvent) {
      const startedAt = performance.now()
      setFlights((current) => {
        const playing = current.map((flight) => flight.event.id)
        return admitThrow(playing, event.id).admitted ? [...current, { event, startedAt }] : current
      })
    }
    socket.on('throw:thrown', onThrown)
    return () => {
      socket.off('throw:thrown', onThrown)
      setFlights([])
    }
  }, [active])

  const release = useCallback(
    (eventId: string) =>
      setFlights((current) => current.filter((flight) => flight.event.id !== eventId)),
    [],
  )

  return { flights, release }
}
