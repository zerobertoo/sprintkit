import { create } from 'zustand'

export const EFFECT_KIND = { dust: 'dust' } as const
export type EffectKind = (typeof EFFECT_KIND)[keyof typeof EFFECT_KIND]

interface EffectsStore {
  trippedEffects: Record<EffectKind, boolean>
  trip: (kind: EffectKind) => void
}

// Not persisted: a slow session says nothing about the next one, which gets another chance.
export const useEffectsStore = create<EffectsStore>((set) => ({
  trippedEffects: { [EFFECT_KIND.dust]: false },
  trip(kind) {
    set((state) => ({ trippedEffects: { ...state.trippedEffects, [kind]: true } }))
  },
}))
