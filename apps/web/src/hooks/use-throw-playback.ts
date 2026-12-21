import { useSyncExternalStore } from 'react'
import { decideThrowPlayback, type ThrowPlayback } from '../lib/throws/motion-preference.ts'
import { createThrowMuteStore } from '../lib/throws/mute-store.ts'

function safeStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

let muteStore: ReturnType<typeof createThrowMuteStore> | null = null

function throwMuteStore() {
  muteStore ??= createThrowMuteStore({
    storage: safeStorage(),
    prefersReducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  })
  return muteStore
}

export function useThrowPlayback(options: { calm?: boolean } = {}): {
  muted: boolean
  playback: ThrowPlayback
  toggleMuted: () => void
} {
  const store = throwMuteStore()
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)

  return {
    muted: state.muted,
    playback: decideThrowPlayback({
      muted: state.muted,
      prefersReducedMotion: state.reduced,
      unmutedUnderReducedMotion: state.unmutedUnderReducedMotion,
      calm: options.calm,
    }),
    toggleMuted: store.toggle,
  }
}
