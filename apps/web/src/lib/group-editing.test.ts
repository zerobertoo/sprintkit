import { MAX_GROUP_NAME_LENGTH, MAX_GROUPS } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  canAddGroup,
  GROUP_NAME_PROBLEM,
  groupDraftsAreDirty,
  groupNameProblem,
  groupsPayloadFrom,
  isGroupNameTaken,
  normalizeGroupName,
  removalNeedsConfirmation,
  unassignedCountOf,
} from './group-editing.ts'

const DEV = { id: 'g-dev', name: 'Dev' }
const QA = { id: 'g-qa', name: 'QA' }

describe('normalizeGroupName', () => {
  it('trims and collapses inner whitespace', () => {
    expect(normalizeGroupName('  Back   end ')).toBe('Back end')
  })

  it('cuts the name at the shared limit', () => {
    expect(normalizeGroupName('x'.repeat(MAX_GROUP_NAME_LENGTH + 5))).toHaveLength(
      MAX_GROUP_NAME_LENGTH,
    )
  })
})

describe('canAddGroup', () => {
  it('allows adding until the shared maximum', () => {
    expect(canAddGroup(MAX_GROUPS - 1)).toBe(true)
    expect(canAddGroup(MAX_GROUPS)).toBe(false)
  })
})

describe('isGroupNameTaken', () => {
  it('ignores case and surrounding spaces', () => {
    expect(isGroupNameTaken(' dev ', ['Dev', 'QA'])).toBe(true)
    expect(isGroupNameTaken('Design', ['Dev', 'QA'])).toBe(false)
  })
})

describe('groupNameProblem', () => {
  it('flags an empty name and a repeated name, and accepts a fresh one', () => {
    expect(groupNameProblem('   ', ['Dev'])).toBe(GROUP_NAME_PROBLEM.empty)
    expect(groupNameProblem('DEV', ['Dev'])).toBe(GROUP_NAME_PROBLEM.duplicate)
    expect(groupNameProblem('QA', ['Dev'])).toBeNull()
  })
})

describe('groupsPayloadFrom', () => {
  it('keeps the id of a group that was kept or renamed and sends null for a new one', () => {
    const payload = groupsPayloadFrom(
      [DEV, QA],
      [
        { id: DEV.id, name: ' Developers ' },
        { id: null, name: 'Design' },
      ],
    )
    expect(payload).toEqual([
      { id: DEV.id, name: 'Developers' },
      { id: null, name: 'Design' },
    ])
  })

  it('sends null for an id the room does not know', () => {
    expect(groupsPayloadFrom([DEV], [{ id: 'ghost', name: 'Ops' }])).toEqual([
      { id: null, name: 'Ops' },
    ])
  })
})

describe('removalNeedsConfirmation', () => {
  const members = [{ groupId: DEV.id }, { groupId: null }]

  it('asks when the group has members', () => {
    expect(removalNeedsConfirmation(DEV.id, members, [])).toBe(true)
  })

  it('asks when the group has a kept result', () => {
    expect(removalNeedsConfirmation(QA.id, members, [{ groupId: QA.id }])).toBe(true)
  })

  it('does not ask for an empty group without results, nor for an unsaved one', () => {
    expect(removalNeedsConfirmation(QA.id, members, [])).toBe(false)
    expect(removalNeedsConfirmation(null, members, [])).toBe(false)
  })
})

describe('groupDraftsAreDirty', () => {
  it('is clean when the drafts match the room, ignoring spacing and blank new rows', () => {
    expect(
      groupDraftsAreDirty(
        [DEV, QA],
        [
          { id: DEV.id, name: ' Dev ' },
          { id: QA.id, name: 'QA' },
          { id: null, name: '  ' },
        ],
      ),
    ).toBe(false)
    expect(groupDraftsAreDirty([], [{ id: null, name: '' }])).toBe(false)
  })

  it('is dirty after a rename, an addition, a removal or a reorder', () => {
    expect(groupDraftsAreDirty([DEV], [{ id: DEV.id, name: 'Developers' }])).toBe(true)
    expect(
      groupDraftsAreDirty(
        [DEV],
        [
          { id: DEV.id, name: 'Dev' },
          { id: null, name: 'Ops' },
        ],
      ),
    ).toBe(true)
    expect(groupDraftsAreDirty([DEV, QA], [{ id: QA.id, name: 'QA' }])).toBe(true)
    expect(
      groupDraftsAreDirty(
        [DEV, QA],
        [
          { id: QA.id, name: 'QA' },
          { id: DEV.id, name: 'Dev' },
        ],
      ),
    ).toBe(true)
  })
})

describe('unassignedCountOf', () => {
  it('counts connected people who are in no existing group', () => {
    const participants = [
      { connected: true, groupId: null },
      { connected: true, groupId: 'g-removed' },
      { connected: true, groupId: DEV.id },
      { connected: false, groupId: null },
    ]
    expect(unassignedCountOf({ groups: [DEV], participants })).toBe(2)
  })
})
