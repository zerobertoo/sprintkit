import type { ParticipantView, PokerRoomView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  activeGroup,
  DECK_ACCESS_BY_TURN_STATE,
  hasKeptResults,
  isParticipantInTurn,
  needsGroupPick,
  VIEWER_TURN_STATE,
  viewerGroup,
  viewerTurnState,
} from './group-turn.ts'

const DEV = { id: 'g-dev', name: 'Dev' }
const QA = { id: 'g-qa', name: 'QA' }

function person(id: string, groupId: string | null): ParticipantView {
  return {
    id,
    name: id,
    connected: true,
    joinedAt: 1,
    avatarSeed: id,
    hasVoted: false,
    signal: null,
    groupId,
  }
}

interface RoomOptions {
  groups?: PokerRoomView['groups']
  activeGroupId?: string | null
  viewerGroupId?: string | null
  groupResults?: PokerRoomView['groupResults']
}

function room({
  groups = [DEV, QA],
  activeGroupId = null,
  viewerGroupId = null,
  groupResults = [],
}: RoomOptions = {}): PokerRoomView {
  return {
    viewerId: 'me',
    participants: [person('me', viewerGroupId), person('other', DEV.id)],
    groups,
    activeGroupId,
    groupResults,
  } as unknown as PokerRoomView
}

describe('viewerTurnState', () => {
  it('is noGroups when the room has no groups', () => {
    expect(viewerTurnState(room({ groups: [] }))).toBe(VIEWER_TURN_STATE.noGroups)
  })

  it('is noTurn while no group has the turn', () => {
    expect(viewerTurnState(room({ viewerGroupId: DEV.id }))).toBe(VIEWER_TURN_STATE.noTurn)
  })

  it('is inTurn when the viewer belongs to the group in turn', () => {
    const view = room({ activeGroupId: DEV.id, viewerGroupId: DEV.id })
    expect(viewerTurnState(view)).toBe(VIEWER_TURN_STATE.inTurn)
  })

  it('is waiting when the viewer belongs to another group', () => {
    const view = room({ activeGroupId: DEV.id, viewerGroupId: QA.id })
    expect(viewerTurnState(view)).toBe(VIEWER_TURN_STATE.waiting)
  })

  it('is observer when the viewer has no group while a turn is open', () => {
    expect(viewerTurnState(room({ activeGroupId: DEV.id }))).toBe(VIEWER_TURN_STATE.observer)
  })

  it('is noTurn for a viewer without a group when no turn is open', () => {
    expect(viewerTurnState(room())).toBe(VIEWER_TURN_STATE.noTurn)
  })

  it('treats a turn that names a missing group as no turn', () => {
    const view = room({ activeGroupId: 'ghost', viewerGroupId: DEV.id })
    expect(viewerTurnState(view)).toBe(VIEWER_TURN_STATE.noTurn)
  })
})

describe('viewerGroup and activeGroup', () => {
  it('resolve the groups, or null', () => {
    const view = room({ activeGroupId: QA.id, viewerGroupId: DEV.id })
    expect(viewerGroup(view)).toEqual(DEV)
    expect(activeGroup(view)).toEqual(QA)
    expect(viewerGroup(room())).toBeNull()
    expect(activeGroup(room())).toBeNull()
  })
})

describe('isParticipantInTurn', () => {
  it('counts everyone in a room without groups', () => {
    expect(isParticipantInTurn(room({ groups: [] }), person('a', null))).toBe(true)
  })

  it('counts only the members of the group in turn', () => {
    const view = room({ activeGroupId: DEV.id })
    expect(isParticipantInTurn(view, person('a', DEV.id))).toBe(true)
    expect(isParticipantInTurn(view, person('b', QA.id))).toBe(false)
    expect(isParticipantInTurn(view, person('c', null))).toBe(false)
  })

  it('counts nobody while no turn is open', () => {
    expect(isParticipantInTurn(room(), person('a', DEV.id))).toBe(false)
    expect(isParticipantInTurn(room({ activeGroupId: 'ghost' }), person('a', 'ghost'))).toBe(false)
  })
})

describe('hasKeptResults', () => {
  it('is true only when a group result is kept', () => {
    const kept = [{ groupId: DEV.id }] as PokerRoomView['groupResults']
    expect(hasKeptResults(room({ groupResults: kept }))).toBe(true)
    expect(hasKeptResults(room())).toBe(false)
  })
})

describe('DECK_ACCESS_BY_TURN_STATE', () => {
  it('covers every turn state', () => {
    expect(Object.keys(DECK_ACCESS_BY_TURN_STATE).sort()).toEqual(
      Object.values(VIEWER_TURN_STATE).sort(),
    )
  })

  it('keeps the deck in place but disabled while waiting or without a turn', () => {
    expect(DECK_ACCESS_BY_TURN_STATE[VIEWER_TURN_STATE.waiting]).toEqual({
      cardsVisible: true,
      cardsEnabled: false,
    })
    expect(DECK_ACCESS_BY_TURN_STATE[VIEWER_TURN_STATE.noTurn]).toEqual({
      cardsVisible: true,
      cardsEnabled: false,
    })
  })

  it("keeps observers' cards in place but disabled", () => {
    expect(DECK_ACCESS_BY_TURN_STATE[VIEWER_TURN_STATE.observer]).toEqual({
      cardsVisible: true,
      cardsEnabled: false,
    })
  })

  it('shows the same cards for a viewer without a group whether or not a turn is open', () => {
    const closed = DECK_ACCESS_BY_TURN_STATE[viewerTurnState(room())]
    const open = DECK_ACCESS_BY_TURN_STATE[viewerTurnState(room({ activeGroupId: DEV.id }))]
    expect(open).toEqual(closed)
  })

  it('gives voters live cards', () => {
    expect(DECK_ACCESS_BY_TURN_STATE[VIEWER_TURN_STATE.inTurn].cardsEnabled).toBe(true)
    expect(DECK_ACCESS_BY_TURN_STATE[VIEWER_TURN_STATE.noGroups].cardsEnabled).toBe(true)
  })
})

describe('needsGroupPick', () => {
  const room = (groupId: string | null, facilitatorId = 'boss') => ({
    viewerId: 'me',
    facilitatorId,
    groups: [{ id: 'g-dev', name: 'Dev' }],
    groupResults: [],
    activeGroupId: null,
    participants: [
      {
        id: 'me',
        name: 'me',
        connected: true,
        joinedAt: 1,
        avatarSeed: 'me',
        hasVoted: false,
        signal: null,
        groupId,
      },
    ],
  })

  it('asks a member without a group, even when the group they had is gone', () => {
    expect(needsGroupPick(room(null))).toBe(true)
    expect(needsGroupPick(room('g-removed'))).toBe(true)
  })

  it('does not ask who has a group, who facilitates or a room without groups', () => {
    expect(needsGroupPick(room('g-dev'))).toBe(false)
    expect(needsGroupPick(room(null, 'me'))).toBe(false)
    expect(needsGroupPick({ ...room(null), groups: [] })).toBe(false)
  })
})
