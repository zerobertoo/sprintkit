import type { ReactionSentEvent } from '@sprintkit/shared'
import { useCallback, useEffect, useRef, useState } from 'react'
import { addBubble, type Bubble, removeBubble } from '../lib/reaction-bubbles.ts'
import { socket } from '../lib/socket.ts'
import { REACTION_CUE } from '../lib/sound/sound-cues.ts'
import { useSound } from './use-sound.ts'

interface ReactionBubbles {
  live: Bubble[]
  // The newest reaction, for the screen reader line.
  latest: ReactionSentEvent | null
  release: (id: string) => void
}

export function useReactionBubbles(): ReactionBubbles {
  const [live, setLive] = useState<Bubble[]>([])
  const [latest, setLatest] = useState<ReactionSentEvent | null>(null)
  const { play } = useSound()
  const playRef = useRef(play)
  playRef.current = play

  useEffect(() => {
    function onSent(event: ReactionSentEvent) {
      setLive((current) => addBubble(current, event, Math.random))
      setLatest(event)
      playRef.current(REACTION_CUE[event.kind])
    }
    socket.on('reaction:sent', onSent)
    return () => {
      socket.off('reaction:sent', onSent)
    }
  }, [])

  const release = useCallback((id: string) => setLive((current) => removeBubble(current, id)), [])

  return { live, latest, release }
}
