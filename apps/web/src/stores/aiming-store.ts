import { create } from 'zustand'
import {
  type AimingAction,
  type AimingState,
  IDLE_AIMING,
  isAiming,
  nextAimingState,
} from '../lib/throws/aiming.ts'

interface AimingStore {
  aiming: AimingState
  // Kept while idle so the popover switch can be set before an item is picked; reset on reload on purpose.
  namedPreference: boolean
  notice: string | null
  dispatch: (action: AimingAction) => void
  setNotice: (notice: string | null) => void
}

export const useAimingStore = create<AimingStore>((set) => ({
  aiming: IDLE_AIMING,
  namedPreference: false,
  notice: null,
  dispatch(action) {
    set((state) => {
      let aiming = nextAimingState(state.aiming, action)
      let namedPreference = state.namedPreference
      if (action.type === 'toggleNamed') {
        namedPreference = !state.namedPreference
        if (isAiming(state.aiming)) aiming = { ...state.aiming, named: namedPreference }
      } else if (action.type === 'pick' && isAiming(aiming)) {
        aiming = { ...aiming, named: namedPreference }
      }
      return { aiming, namedPreference, notice: null }
    })
  },
  setNotice: (notice) => set({ notice }),
}))
