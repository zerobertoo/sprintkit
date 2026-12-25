import { create } from 'zustand'
import type { CardChoice, DiscardRisk } from '../lib/card-script.ts'

interface PendingDiscard {
  risk: DiscardRisk
  groupName: string
  run: () => void
}

// Outside the panel because the step button lives elsewhere on narrow screens and in the first-person view.
interface CardScriptStore extends CardChoice {
  pending: PendingDiscard | null
  pick: (groupId: string, card: string) => void
  edit: (groupId: string) => void
  guard: (risk: DiscardRisk | null, groupName: string, run: () => void) => void
  accept: () => void
  keep: () => void
  reset: () => void
}

const NOTHING_CHOSEN = { picked: null, editingGroupId: null, pending: null }

export const useCardScriptStore = create<CardScriptStore>((set, get) => ({
  ...NOTHING_CHOSEN,
  pick: (groupId, card) => set({ picked: { groupId, card } }),
  edit: (groupId) => set({ editingGroupId: groupId, picked: null, pending: null }),
  guard: (risk, groupName, run) => {
    if (risk === null) {
      set({ pending: null })
      run()
    } else set({ pending: { risk, groupName, run } })
  },
  accept: () => {
    const { pending } = get()
    set({ pending: null })
    pending?.run()
  },
  keep: () => set({ pending: null }),
  reset: () => set(NOTHING_CHOSEN),
}))
