import type { PokerRoomView } from '@sprintkit/shared'
import { useEffect } from 'react'
import { tableHintOf } from '../lib/mood-hint.ts'
import { SOUND_CUE } from '../lib/sound/sound-cues.ts'
import { tableMoodOf } from '../lib/table-mood.ts'
import { useArrivals } from './use-arrivals.ts'
import { useCopy } from './use-copy.ts'
import { useMoodAnnouncement } from './use-mood-announcement.ts'
import { useReactionBubbles } from './use-reaction-bubbles.ts'
import { useSound } from './use-sound.ts'

/** What the table tells apart from the seats: who arrived (with its sound), reactions and the mood. */
export function useTableAnnouncements(view: PokerRoomView) {
  const copy = useCopy()
  const arrivals = useArrivals(view.participants, view.viewerId)
  const { play } = useSound()
  useEffect(() => {
    if (arrivals.size > 0) play(SOUND_CUE.arrival)
  }, [arrivals, play])
  const reactions = useReactionBubbles()
  const mood = tableMoodOf(view)
  const moodHint = tableHintOf(view, mood, copy)
  const moodAnnouncement = useMoodAnnouncement(mood, moodHint, view.activeGroupId)
  return { arrivals, reactions, mood, moodHint, moodAnnouncement }
}
