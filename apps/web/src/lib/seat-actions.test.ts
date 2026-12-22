import type { ParticipantView, PokerRoomView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { seatActionsOf } from './seat-actions.ts'

const actions = {
  onRegenerateAvatar: () => {},
  onTransferFacilitator: () => {},
  onRemoveParticipant: () => {},
  onMoveParticipantToGroup: () => {},
}

const participant = (id: string, connected = true) =>
  ({ id, connected, groupId: null }) as ParticipantView

const room = (viewerId: string, groups: PokerRoomView['groups'] = []) =>
  ({ viewerId, facilitatorId: 'host', groups }) as PokerRoomView

describe('seatActionsOf', () => {
  it('gives a guest nothing over someone else', () => {
    expect(seatActionsOf(room('guest'), participant('other'), actions)).toEqual({})
  })

  it('gives everyone a new face on their own seat only', () => {
    expect(Object.keys(seatActionsOf(room('guest'), participant('guest'), actions))).toEqual([
      'onRegenerateAvatar',
    ])
  })

  it('lets the facilitator hand over or remove a connected person', () => {
    expect(Object.keys(seatActionsOf(room('host'), participant('other'), actions))).toEqual([
      'onMakeFacilitator',
      'onRemove',
    ])
  })

  it('does not hand the room to someone who dropped', () => {
    expect(Object.keys(seatActionsOf(room('host'), participant('other', false), actions))).toEqual([
      'onRemove',
    ])
  })

  it('offers moving between groups once there are groups', () => {
    const groups = [{ id: 'g1', name: 'Dev', color: 'teal' }] as unknown as PokerRoomView['groups']
    expect(seatActionsOf(room('host', groups), participant('other'), actions).moveToGroup).toEqual(
      expect.objectContaining({ groups, groupId: null }),
    )
  })
})
