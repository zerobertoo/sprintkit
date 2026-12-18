import type { RoomGroup } from '@sprintkit/shared'

// Theme tokens (styles/tokens.css), so each color follows light and dark.
export const GROUP_PALETTE = Array.from({ length: 8 }, (_, index) => `var(--group-${index})`)

export function groupColorOf(groups: readonly RoomGroup[], groupId: string | null): string | null {
  const index = groups.findIndex((group) => group.id === groupId)
  if (index === -1) return null
  return GROUP_PALETTE[index % GROUP_PALETTE.length] ?? null
}
