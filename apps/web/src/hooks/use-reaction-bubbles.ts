import type { ReactionSentEvent } from '@sprintkit/shared'
import { useCallback, useEffect, useState } from 'react'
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

// `tryParticles` takes the reaction when it can draw it as a burst; otherwise the bubble is the fallback.
export function useReactionBubbles(
  tryParticles: (event: ReactionSentEvent) => boolean,
): ReactionBubbles {
  const [live, setLive] = useState<Bubble[]>([])
  const [latest, setLatest] = useState<ReactionSentEvent | null>(null)
  const { play } = useSound()

  useEffect(() => {
    function onSent(event: ReactionSentEvent) {
      if (!tryParticles(event)) setLive((current) => addBubble(current, event, Math.random))
      setLatest(event)
      play(REACTION_CUE[event.kind])
    }
    socket.on('reaction:sent', onSent)
    return () => {
      socket.off('reaction:sent', onSent)
    }
  }, [play, tryParticles])

  const release = useCallback((id: string) => setLive((current) => removeBubble(current, id)), [])

  return { live, latest, release }
}
