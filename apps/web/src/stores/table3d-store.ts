import { create } from 'zustand'
import { readStoredTable3dChoice, writeStoredTable3dChoice } from '../lib/table3d/preference.ts'

// Reading the property itself can throw (blocked site data), not just the calls on it.
function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

interface Table3dStore {
  enabled: boolean
  // Published by the room, which measures the header, for the header toggle to read.
  stageHeight: number
  setEnabled: (enabled: boolean) => void
  setStageHeight: (stageHeight: number) => void
}

export const useTable3dStore = create<Table3dStore>((set) => ({
  enabled: readStoredTable3dChoice(browserStorage()),
  // Until a room measures it, nothing is too short.
  stageHeight: Number.POSITIVE_INFINITY,
  setEnabled(enabled) {
    writeStoredTable3dChoice(browserStorage(), enabled)
    set({ enabled })
  },
  setStageHeight(stageHeight) {
    set({ stageHeight })
  },
}))
