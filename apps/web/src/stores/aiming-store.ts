import { create } from 'zustand'
import {
  type AimingAction,
  type AimingState,
  IDLE_AIMING,
  nextAimingState,
} from '../lib/throws/aiming.ts'

interface AimingStore {
  aiming: AimingState
  notice: string | null
  dispatch: (action: AimingAction) => void
  setNotice: (notice: string | null) => void
}

export const useAimingStore = create<AimingStore>((set) => ({
  aiming: IDLE_AIMING,
  notice: null,
  dispatch(action) {
    set((state) => ({ aiming: nextAimingState(state.aiming, action), notice: null }))
  },
  setNotice: (notice) => set({ notice }),
}))
