import type { ParticipantView, PokerRoomView, RoomGroup } from '@sprintkit/shared'

export const VIEWER_TURN_STATE = {
  noGroups: 'no-groups',
  noTurn: 'no-turn',
  inTurn: 'in-turn',
  waiting: 'waiting',
  observer: 'observer',
} as const

export type ViewerTurnState = (typeof VIEWER_TURN_STATE)[keyof typeof VIEWER_TURN_STATE]

const VIEWER_TURN_STATES: readonly string[] = Object.values(VIEWER_TURN_STATE)

export function isViewerTurnState(value: unknown): value is ViewerTurnState {
  return typeof value === 'string' && VIEWER_TURN_STATES.includes(value)
}

type GroupView = Pick<
  PokerRoomView,
  'groups' | 'activeGroupId' | 'participants' | 'viewerId' | 'groupResults'
>

function groupById(view: Pick<GroupView, 'groups'>, groupId: string | null): RoomGroup | null {
  if (groupId === null) return null
  return view.groups.find((group) => group.id === groupId) ?? null
}

export function viewerGroup(view: GroupView): RoomGroup | null {
  const viewer = view.participants.find((participant) => participant.id === view.viewerId)
  return groupById(view, viewer?.groupId ?? null)
}

export function activeGroup(view: Pick<GroupView, 'groups' | 'activeGroupId'>): RoomGroup | null {
  return groupById(view, view.activeGroupId)
}

export function viewerTurnState(view: GroupView): ViewerTurnState {
  if (view.groups.length === 0) return VIEWER_TURN_STATE.noGroups
  if (activeGroup(view) === null) return VIEWER_TURN_STATE.noTurn
  const mine = viewerGroup(view)
  if (mine === null) return VIEWER_TURN_STATE.observer
  return mine.id === view.activeGroupId ? VIEWER_TURN_STATE.inTurn : VIEWER_TURN_STATE.waiting
}

const VOTING_TURN_STATES: readonly ViewerTurnState[] = [
  VIEWER_TURN_STATE.noGroups,
  VIEWER_TURN_STATE.inTurn,
]

export function canViewerVote(view: GroupView): boolean {
  return VOTING_TURN_STATES.includes(viewerTurnState(view))
}

interface DeckAccess {
  cardsVisible: boolean
  cardsEnabled: boolean
}

export const DECK_ACCESS_BY_TURN_STATE: Record<ViewerTurnState, DeckAccess> = {
  [VIEWER_TURN_STATE.noGroups]: { cardsVisible: true, cardsEnabled: true },
  [VIEWER_TURN_STATE.inTurn]: { cardsVisible: true, cardsEnabled: true },
  [VIEWER_TURN_STATE.waiting]: { cardsVisible: true, cardsEnabled: false },
  [VIEWER_TURN_STATE.noTurn]: { cardsVisible: true, cardsEnabled: false },
  [VIEWER_TURN_STATE.observer]: { cardsVisible: false, cardsEnabled: false },
}

// Without groups everybody votes; with groups only the members of the group in turn do.
export function isParticipantInTurn(
  view: Pick<GroupView, 'groups' | 'activeGroupId'>,
  participant: Pick<ParticipantView, 'groupId'>,
): boolean {
  if (view.groups.length === 0) return true
  const turn = activeGroup(view)
  return turn !== null && participant.groupId === turn.id
}

export function hasKeptResults(view: Pick<GroupView, 'groupResults'>): boolean {
  return view.groupResults.length > 0
}
