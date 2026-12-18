import type { ReactionSentEvent } from '@sprintkit/shared'
import { useCallback, useEffect, useState } from 'react'
import { addBubble, type Bubble, removeBubble } from '../lib/reaction-bubbles.ts'
import { socket } from '../lib/socket.ts'

interface ReactionBubbles {
  live: Bubble[]
  // The newest reaction, for the screen reader line.
  latest: ReactionSentEvent | null
  release: (id: string) => void
}

export function useReactionBubbles(): ReactionBubbles {
  const [live, setLive] = useState<Bubble[]>([])
  const [latest, setLatest] = useState<ReactionSentEvent | null>(null)

  useEffect(() => {
    function onSent(event: ReactionSentEvent) {
      setLive((current) => addBubble(current, event, Math.random))
      setLatest(event)
    }
    socket.on('reaction:sent', onSent)
    return () => {
      socket.off('reaction:sent', onSent)
    }
  }, [])

  const release = useCallback((id: string) => setLive((current) => removeBubble(current, id)), [])

  return { live, latest, release }
}
