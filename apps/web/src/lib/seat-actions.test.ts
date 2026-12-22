import type { ParticipantView, PokerRoomView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { en } from './i18n/en.ts'
import { seatActionsOf, seatAimOf } from './seat-actions.ts'
import { AIMING_PHASE, IDLE_AIMING } from './throws/aiming.ts'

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

describe('seatAimOf', () => {
  const holding = (kind: 'confetti' | 'tomato') =>
    ({ phase: AIMING_PHASE.aiming, kind, named: false }) as const
  const other = { id: 'other', name: 'Bia' } as ParticipantView
  const aimOf = (aiming: Parameters<typeof seatAimOf>[0]['aiming'], target = other) =>
    seatAimOf({ aiming, viewerId: 'me', copy: en.throws, onThrow: () => {} }, target)

  it('offers no target while nothing is picked', () => {
    expect(aimOf(IDLE_AIMING)).toBeUndefined()
  })

  it('offers no target on the viewer seat', () => {
    expect(aimOf(holding('confetti'), { id: 'me', name: 'Ana' } as ParticipantView)).toBeUndefined()
  })

  it('throws at the person picked', () => {
    const targets: unknown[] = []
    const aim = seatAimOf(
      {
        aiming: holding('confetti'),
        viewerId: 'me',
        copy: en.throws,
        onThrow: (target) => targets.push(target),
      },
      other,
    )
    aim?.onAim()
    expect(aim).toMatchObject({ label: en.throws.atSeat('Bia'), disabled: false })
    expect(targets).toEqual([{ type: 'seat', participantId: 'other' }])
  })

  it('refuses a tomato at a seat and says why', () => {
    expect(aimOf(holding('tomato'))).toMatchObject({
      label: en.throws.noTomatoAtSeat('Bia'),
      disabled: true,
    })
  })
})
