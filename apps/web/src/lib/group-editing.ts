import { MAX_GROUP_NAME_LENGTH, MAX_GROUPS, type RoomGroup } from '@sprintkit/shared'

export interface EditableGroup {
  id: string | null
  name: string
}

export const GROUP_NAME_PROBLEM = { empty: 'empty', duplicate: 'duplicate' } as const
export type GroupNameProblem = (typeof GROUP_NAME_PROBLEM)[keyof typeof GROUP_NAME_PROBLEM]

export function normalizeGroupName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, MAX_GROUP_NAME_LENGTH).trim()
}

// Above this the buttons no longer fit beside a name, so the row opens a list instead.
export const SEGMENTED_GROUP_LIMIT = 4

export function unassignedCountOf(view: {
  groups: readonly RoomGroup[]
  participants: readonly { connected: boolean; groupId: string | null }[]
}): number {
  return view.participants.filter(
    ({ connected, groupId }) => connected && !view.groups.some(({ id }) => id === groupId),
  ).length
}

export function canAddGroup(groupCount: number): boolean {
  return groupCount < MAX_GROUPS
}

export function isGroupNameTaken(name: string, otherNames: readonly string[]): boolean {
  const wanted = normalizeGroupName(name).toLowerCase()
  return otherNames.some((other) => normalizeGroupName(other).toLowerCase() === wanted)
}

export function groupNameProblem(
  name: string,
  otherNames: readonly string[],
): GroupNameProblem | null {
  if (normalizeGroupName(name) === '') return GROUP_NAME_PROBLEM.empty
  return isGroupNameTaken(name, otherNames) ? GROUP_NAME_PROBLEM.duplicate : null
}

// An id the room does not know is sent as null, so the server never has to trust a stale one.
export function groupsPayloadFrom(
  existing: readonly RoomGroup[],
  edited: readonly EditableGroup[],
): EditableGroup[] {
  const knownIds = new Set(existing.map((group) => group.id))
  return edited.map((group) => ({
    id: group.id !== null && knownIds.has(group.id) ? group.id : null,
    name: normalizeGroupName(group.name),
  }))
}

// Removing a group turns its members into observers and drops its kept result.
export function removalNeedsConfirmation(
  groupId: string | null,
  participants: readonly { groupId: string | null }[],
  groupResults: readonly { groupId: string }[],
): boolean {
  if (groupId === null) return false
  return (
    participants.some((participant) => participant.groupId === groupId) ||
    groupResults.some((result) => result.groupId === groupId)
  )
}

// Blank new rows do not count: they are dropped on save.
export function groupDraftsAreDirty(
  existing: readonly RoomGroup[],
  drafts: readonly EditableGroup[],
): boolean {
  const filled = drafts.filter(
    (draft) => draft.id !== null || normalizeGroupName(draft.name) !== '',
  )
  if (filled.length !== existing.length) return true
  return filled.some((draft, index) => {
    const original = existing[index]
    return draft.id !== original?.id || normalizeGroupName(draft.name) !== original.name
  })
}
