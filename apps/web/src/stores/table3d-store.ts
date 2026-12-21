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
  // Published by the room table, which is the one that measures the column; the header toggle reads it.
  layoutFits: boolean
  setEnabled: (enabled: boolean) => void
  setLayoutFits: (layoutFits: boolean) => void
}

export const useTable3dStore = create<Table3dStore>((set) => ({
  enabled: readStoredTable3dChoice(browserStorage()),
  layoutFits: true,
  setEnabled(enabled) {
    writeStoredTable3dChoice(browserStorage(), enabled)
    set({ enabled })
  },
  setLayoutFits(layoutFits) {
    set({ layoutFits })
  },
}))
