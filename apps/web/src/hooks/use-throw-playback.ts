import { useCallback, useEffect, useState } from 'react'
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

// Every instance (the retro tray, the poker popover and layer) shares one saved choice, so a change reaches all of them.
const subscribers = new Set<() => void>()

export function useThrowPlayback(options: { calm?: boolean } = {}): {
  muted: boolean
  playback: ThrowPlayback
  toggleMuted: () => void
} {
  const [state, setState] = useState(() => {
    const reduced = systemPrefersReducedMotion()
    return { reduced, ...readThrowMute(safeStorage(), reduced) }
  })

  useEffect(() => {
    const refresh = () =>
      setState((current) => ({
        reduced: current.reduced,
        ...readThrowMute(safeStorage(), current.reduced),
      }))
    subscribers.add(refresh)
    return () => {
      subscribers.delete(refresh)
    }
  }, [])

  const toggleMuted = useCallback(() => {
    setState((current) => {
      const muted = !current.muted
      writeThrowMute(safeStorage(), muted)
      return { ...current, muted, unmutedUnderReducedMotion: !muted && current.reduced }
    })
    queueMicrotask(() => {
      for (const notify of subscribers) notify()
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
