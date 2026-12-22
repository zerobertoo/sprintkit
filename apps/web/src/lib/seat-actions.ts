import {
  type ParticipantView,
  type PokerRoomView,
  type RoomGroup,
  THROW_AIM,
} from '@sprintkit/shared'
import type { Copy } from './i18n/en.ts'
import { type AimingState, type AimTarget, canLandAt, isAiming } from './throws/aiming.ts'

export interface SeatActionHandlers {
  onRegenerateAvatar: () => void
  onTransferFacilitator: (participantId: string) => void
  onRemoveParticipant: (participantId: string) => void
  onMoveParticipantToGroup: (participantId: string, groupId: string | null) => void
}

export interface SeatActions {
  onRegenerateAvatar?: () => void
  onMakeFacilitator?: () => void
  onRemove?: () => void
  moveToGroup?: {
    groups: RoomGroup[]
    groupId: string | null
    onMove: (groupId: string | null) => void
  }
}

/** What the viewer may do from someone's seat; an action that is not allowed is left out. */
export function seatActionsOf(
  view: PokerRoomView,
  participant: ParticipantView,
  handlers: SeatActionHandlers,
): SeatActions {
  if (participant.id === view.viewerId) {
    return { onRegenerateAvatar: handlers.onRegenerateAvatar }
  }
  if (view.viewerId !== view.facilitatorId) return {}
  const { id, connected, groupId } = participant
  return {
    ...(connected && { onMakeFacilitator: () => handlers.onTransferFacilitator(id) }),
    onRemove: () => handlers.onRemoveParticipant(id),
    ...(view.groups.length > 0 && {
      moveToGroup: {
        groups: view.groups,
        groupId,
        onMove: (next: string | null) => handlers.onMoveParticipantToGroup(id, next),
      },
    }),
  }
}

export interface SeatAim {
  label: string
  disabled: boolean
  onAim: () => void
}

/** The throw target over someone's seat; none while nothing is picked, or on the viewer's own seat. */
export function seatAimOf(
  {
    aiming,
    viewerId,
    copy,
    onThrow,
  }: {
    aiming: AimingState
    viewerId: string
    copy: Copy['throws']
    onThrow: (target: AimTarget) => unknown
  },
  participant: ParticipantView,
): SeatAim | undefined {
  if (!isAiming(aiming) || participant.id === viewerId) return undefined
  const target = { type: THROW_AIM.seat, participantId: participant.id } as const
  const allowed = canLandAt(aiming, target)
  return {
    label: allowed ? copy.atSeat(participant.name) : copy.noTomatoAtSeat(participant.name),
    disabled: !allowed,
    onAim: () => void onThrow(target),
  }
}
