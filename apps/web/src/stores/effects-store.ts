import { create } from 'zustand'

export const EFFECT_KIND = { dust: 'dust' } as const
export type EffectKind = (typeof EFFECT_KIND)[keyof typeof EFFECT_KIND]

interface EffectsStore {
  trippedEffects: Record<EffectKind, boolean>
  trip: (kind: EffectKind) => void
  // Counts the puffs asked for; the felt reacts to each increase.
  puffCount: number
  requestPuff: () => void
}

// Not persisted: a slow session says nothing about the next one, which gets another chance.
export const useEffectsStore = create<EffectsStore>((set) => ({
  trippedEffects: { [EFFECT_KIND.dust]: false },
  puffCount: 0,
  requestPuff() {
    set((state) => ({ puffCount: state.puffCount + 1 }))
  },
  trip(kind) {
    set((state) => ({ trippedEffects: { ...state.trippedEffects, [kind]: true } }))
  },
}))
