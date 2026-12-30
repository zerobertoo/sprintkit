import type { PokerRoomView, ThrowThrownEvent } from '@sprintkit/shared'
import { useEffect, useState } from 'react'
import { socket } from '../lib/socket.ts'
import { landsOnViewer } from '../lib/throws/poker-throws.ts'
import { useCopy } from './use-copy.ts'

/** The screen-reader line for a throw that lands on the viewer, whether or not it is drawn. */
export function useIncomingThrowAnnouncement({
  viewerId,
  participants,
}: Pick<PokerRoomView, 'viewerId' | 'participants'>): { eventId: string; text: string } {
  const copy = useCopy()
  const [message, setMessage] = useState({ eventId: '', text: '' })

  useEffect(() => {
    function onThrown(event: ThrowThrownEvent) {
      const thrower = participants.find((participant) => participant.id === event.throwerId)
      if (thrower && landsOnViewer(event, viewerId)) {
        const text = copy.throws.toYou(thrower.name, copy.throws.names[event.kind])
        setMessage({ eventId: event.id, text })
      }
    }
    socket.on('throw:thrown', onThrown)
    return () => {
      socket.off('throw:thrown', onThrown)
    }
  }, [viewerId, participants, copy])

  return message
}
