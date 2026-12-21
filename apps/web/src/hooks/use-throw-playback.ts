import { useCallback, useState } from 'react'
import {
  decideThrowPlayback,
  readThrowMute,
  type ThrowPlayback,
  writeThrowMute,
} from '../lib/throws/motion-preference.ts'

function safeStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function systemPrefersReducedMotion(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useThrowPlayback(options: { calm?: boolean } = {}): {
  muted: boolean
  playback: ThrowPlayback
  toggleMuted: () => void
} {
  const [state, setState] = useState(() => {
    const reduced = systemPrefersReducedMotion()
    return { reduced, ...readThrowMute(safeStorage(), reduced) }
  })

  const toggleMuted = useCallback(() => {
    setState((current) => {
      const muted = !current.muted
      writeThrowMute(safeStorage(), muted)
      return { ...current, muted, unmutedUnderReducedMotion: !muted && current.reduced }
    })
  }, [])

  return {
    muted: state.muted,
    playback: decideThrowPlayback({
      muted: state.muted,
      prefersReducedMotion: state.reduced,
      unmutedUnderReducedMotion: state.unmutedUnderReducedMotion,
      calm: options.calm,
    }),
    toggleMuted,
  }
}
