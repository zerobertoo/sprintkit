import { readThrowMute, writeThrowMute } from './motion-preference.ts'

export interface ThrowMuteSnapshot {
  muted: boolean
  unmutedUnderReducedMotion: boolean
  reduced: boolean
}

interface ThrowMuteStoreDeps {
  storage: Pick<Storage, 'getItem' | 'setItem'> | null
  prefersReducedMotion: boolean
}

/**
 * One choice for every place that shows throws (the retro tray, the poker popover and layer). The value
 * lives here, in memory; storage only seeds it and keeps it for the next visit, so it also holds when
 * storage is unavailable.
 */
export function createThrowMuteStore({ storage, prefersReducedMotion }: ThrowMuteStoreDeps) {
  let snapshot: ThrowMuteSnapshot = {
    ...readThrowMute(storage, prefersReducedMotion),
    reduced: prefersReducedMotion,
  }
  const listeners = new Set<() => void>()

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    toggle() {
      const muted = !snapshot.muted
      writeThrowMute(storage, muted)
      snapshot = {
        muted,
        unmutedUnderReducedMotion: !muted && prefersReducedMotion,
        reduced: prefersReducedMotion,
      }
      for (const listener of listeners) listener()
    },
  }
}
