import { create } from 'zustand'
import {
  type MotionLevel,
  readStoredMotionChoice,
  writeStoredMotionChoice,
} from '../lib/motion/motion-level.ts'

// Reading the property itself can throw (blocked site data), not just the calls on it.
function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

interface MotionStore {
  // Null until the person chooses: the level then follows the system.
  choice: MotionLevel | null
  setChoice: (level: MotionLevel) => void
}

export const useMotionStore = create<MotionStore>((set) => ({
  choice: readStoredMotionChoice(browserStorage()),
  setChoice(level) {
    writeStoredMotionChoice(browserStorage(), level)
    set({ choice: level })
  },
}))
