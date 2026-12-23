import { create } from 'zustand'

export interface DraftGroup {
  key: number
  id: string | null
  name: string
}

// Outside the editor because the felt remounts it when the table swaps layouts, mid typing.
interface GroupsEditorStore {
  open: boolean
  drafts: DraftGroup[] | null
  setOpen: (open: boolean) => void
  setDrafts: (drafts: DraftGroup[]) => void
}

export const useGroupsEditorStore = create<GroupsEditorStore>((set) => ({
  open: false,
  drafts: null,
  setOpen: (open) => set(open ? { open } : { open, drafts: null }),
  setDrafts: (drafts) => set({ drafts }),
}))
