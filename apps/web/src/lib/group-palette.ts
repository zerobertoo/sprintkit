import type { RoomGroup } from '@sprintkit/shared'

// Theme tokens (styles/tokens.css), so each color follows light and dark.
export const GROUP_PALETTE = Array.from({ length: 8 }, (_, index) => `var(--group-${index})`)

export function groupColorOf(groups: readonly RoomGroup[], groupId: string | null): string | null {
  const index = groups.findIndex((group) => group.id === groupId)
  if (index === -1) return null
  return GROUP_PALETTE[index % GROUP_PALETTE.length] ?? null
}

// Undefined while the room has no groups, so a plain room shows no badge at all.
export function groupBadgeOf(
  groups: readonly RoomGroup[],
  groupId: string | null,
  noGroupName: string,
): { name: string; color: string | null } | undefined {
  if (groups.length === 0) return undefined
  return {
    name: groups.find((group) => group.id === groupId)?.name ?? noGroupName,
    color: groupColorOf(groups, groupId),
  }
}
