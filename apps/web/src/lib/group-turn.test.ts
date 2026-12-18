import type { ParticipantView, PokerRoomView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  activeGroup,
  canViewerVote,
  hasKeptResults,
  isViewerTurnState,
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
})

describe('isViewerTurnState', () => {
  it('accepts the registry values only', () => {
    expect(isViewerTurnState(VIEWER_TURN_STATE.inTurn)).toBe(true)
    expect(isViewerTurnState('nope')).toBe(false)
  })
})

describe('canViewerVote', () => {
  it('allows voting without groups and in turn only', () => {
    expect(canViewerVote(room({ groups: [] }))).toBe(true)
    expect(canViewerVote(room({ activeGroupId: DEV.id, viewerGroupId: DEV.id }))).toBe(true)
    expect(canViewerVote(room({ viewerGroupId: DEV.id }))).toBe(false)
    expect(canViewerVote(room({ activeGroupId: DEV.id, viewerGroupId: QA.id }))).toBe(false)
    expect(canViewerVote(room({ activeGroupId: DEV.id }))).toBe(false)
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

describe('hasKeptResults', () => {
  it('is true only when a group result is kept', () => {
    const kept = [{ groupId: DEV.id }] as PokerRoomView['groupResults']
    expect(hasKeptResults(room({ groupResults: kept }))).toBe(true)
    expect(hasKeptResults(room())).toBe(false)
  })
})
