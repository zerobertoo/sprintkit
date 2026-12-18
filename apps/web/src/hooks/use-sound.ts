import { useCallback } from 'react'
import { isCueAudible, type SoundCue } from '../lib/sound/sound-cues.ts'
import { soundEngine } from '../lib/sound/sound-engine.ts'
import { useSoundStore } from '../stores/sound-store.ts'
import { useMotionLevel } from './use-motion-level.ts'

export function useSound(): { play: (cue: SoundCue) => void } {
  const muted = useSoundStore((state) => state.muted)
  const { calm } = useMotionLevel()

  const play = useCallback(
    (cue: SoundCue) => {
      if (isCueAudible(cue, { muted, calm })) soundEngine.play(cue)
    },
    [muted, calm],
  )

  return { play }
}
