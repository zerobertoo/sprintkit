import { useCallback, useRef } from 'react'
import { isCueAudible, type SoundCue } from '../lib/sound/sound-cues.ts'
import { soundEngine } from '../lib/sound/sound-engine.ts'
import { useSoundStore } from '../stores/sound-store.ts'
import { useMotionLevel } from './use-motion-level.ts'

export function useSound(): { play: (cue: SoundCue) => void } {
  const { calm } = useMotionLevel()
  const calmRef = useRef(calm)
  calmRef.current = calm

  // Stable on purpose: effects that play sounds must not rerun when mute or calm change.
  const play = useCallback((cue: SoundCue) => {
    const { muted } = useSoundStore.getState()
    if (isCueAudible(cue, { muted, calm: calmRef.current })) soundEngine.play(cue)
  }, [])

  return { play }
}
