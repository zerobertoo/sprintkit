import type { ParticipantView, PokerRoomView, RoomGroup } from '@sprintkit/shared'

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
