import { create } from 'zustand'
import { readSoundMuted, writeSoundMuted } from '../lib/sound/sound-preference.ts'

// Reading the property itself can throw (blocked site data), not just the calls on it.
function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

interface SoundStore {
  muted: boolean
  toggleMuted: () => void
}

export const useSoundStore = create<SoundStore>((set, get) => ({
  muted: readSoundMuted(browserStorage()),
  toggleMuted() {
    const muted = !get().muted
    writeSoundMuted(browserStorage(), muted)
    set({ muted })
  },
}))
