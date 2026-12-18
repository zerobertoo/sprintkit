import type { RoomGroup } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { GROUP_PALETTE, groupBadgeOf, groupColorOf } from './group-palette.ts'

function groupsOf(count: number): RoomGroup[] {
  return Array.from({ length: count }, (_, index) => ({ id: `g${index}`, name: `G${index}` }))
}

describe('groupColorOf', () => {
  it('gives the same color to the same group every time', () => {
    const groups = groupsOf(3)
    expect(groupColorOf(groups, 'g1')).toBe(groupColorOf(groups, 'g1'))
    expect(groupColorOf(groupsOf(3), 'g1')).toBe(groupColorOf(groups, 'g1'))
  })

  it('never repeats a color among the first 8 groups', () => {
    const groups = groupsOf(8)
    const colors = groups.map((group) => groupColorOf(groups, group.id))
    expect(new Set(colors).size).toBe(8)
  })

  it('cycles through the palette after its size', () => {
    const groups = groupsOf(GROUP_PALETTE.length + 2)
    expect(groupColorOf(groups, `g${GROUP_PALETTE.length}`)).toBe(groupColorOf(groups, 'g0'))
    expect(groupColorOf(groups, `g${GROUP_PALETTE.length + 1}`)).toBe(groupColorOf(groups, 'g1'))
  })

  it('has no color for someone without a group or for an unknown group', () => {
    expect(groupColorOf(groupsOf(2), null)).toBeNull()
    expect(groupColorOf(groupsOf(2), 'ghost')).toBeNull()
  })

  it('has no badge in a room without groups and names the missing group otherwise', () => {
    expect(groupBadgeOf([], null, 'No group')).toBeUndefined()
    const groups = groupsOf(2)
    expect(groupBadgeOf(groups, 'g1', 'No group')).toEqual({
      name: 'G1',
      color: groupColorOf(groups, 'g1'),
    })
    expect(groupBadgeOf(groups, null, 'No group')).toEqual({ name: 'No group', color: null })
  })

  it('uses the theme tokens, so each color follows light and dark', () => {
    for (const color of GROUP_PALETTE) expect(color).toMatch(/^var\(--group-\d\)$/)
  })
})
