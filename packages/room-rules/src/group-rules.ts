import {
  ERROR_CODE,
  MAX_GROUP_NAME_LENGTH,
  MAX_GROUPS,
  PHASE,
  type RoomGroup,
} from '@sprintkit/shared'
import { isPokerRoom, type PokerRoom, type Room, type RuleResult } from './types.ts'

export interface GroupEntry {
  id: string | null
  name: string
}

// Lives here, not in room-rules.ts, which imports it: the other direction would be an import cycle.
export function startVotingRound<Kind extends PokerRoom>(room: Kind): Kind {
  const participants = Object.fromEntries(
    Object.entries(room.participants).map(([id, participant]) => [
      id,
      { ...participant, signal: null },
    ]),
  )
  return {
    ...room,
    participants,
    phase: PHASE.voting,
    revealsAt: null,
    votes: {},
    timer: null,
    round: room.round + 1,
  }
}

const MAX_ID_ATTEMPTS = 8

// A generated id must not reuse one the room already has or one handed out earlier in this call.
function freshGroupId(
  newGroupId: () => string,
  existingIds: ReadonlySet<string>,
  seenIds: ReadonlySet<string>,
): string | null {
  for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt++) {
    const id = newGroupId()
    if (!existingIds.has(id) && !seenIds.has(id)) return id
  }
  return null
}

export function setGroups<Kind extends Room>(
  room: Kind,
  actorId: string,
  entries: GroupEntry[],
  newGroupId: () => string,
): RuleResult<Kind> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  if (actorId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  if (entries.length > MAX_GROUPS) return { ok: false, error: ERROR_CODE.invalidPayload }

  const existingIds = new Set(room.groups.map(({ id }) => id))
  const seenNames = new Set<string>()
  const seenIds = new Set<string>()
  const groups: RoomGroup[] = []
  for (const entry of entries) {
    const name = entry.name.trim()
    const nameKey = name.toLowerCase()
    if (name === '' || name.length > MAX_GROUP_NAME_LENGTH || seenNames.has(nameKey))
      return { ok: false, error: ERROR_CODE.invalidPayload }
    if (entry.id !== null && (!existingIds.has(entry.id) || seenIds.has(entry.id))) {
      return { ok: false, error: ERROR_CODE.invalidPayload }
    }
    seenNames.add(nameKey)
    const id = entry.id ?? freshGroupId(newGroupId, existingIds, seenIds)
    if (id === null) return { ok: false, error: ERROR_CODE.invalidPayload }
    seenIds.add(id)
    groups.push({ id, name })
  }

  const keptIds = new Set(groups.map(({ id }) => id))
  const removedIds = room.groups.map(({ id }) => id).filter((id) => !keptIds.has(id))
  if (removedIds.length === 0) {
    // Votes cast before the first group existed belong to no turn, so the round starts over.
    const firstGroupCreated = room.groups.length === 0 && groups.length > 0
    const value = firstGroupCreated ? startVotingRound({ ...room, groups }) : { ...room, groups }
    return { ok: true, value: value as Kind }
  }

  const participants = Object.fromEntries(
    Object.entries(room.participants).map(([id, participant]) => [
      id,
      participant.groupId !== null && !keptIds.has(participant.groupId)
        ? { ...participant, groupId: null }
        : participant,
    ]),
  )
  const groupResults = Object.fromEntries(
    Object.entries(room.groupResults).filter(([groupId]) => keptIds.has(groupId)),
  )
  const updated: PokerRoom = { ...room, groups, participants, groupResults }
  const turnWasRemoved = room.activeGroupId !== null && !keptIds.has(room.activeGroupId)
  const value = turnWasRemoved ? startVotingRound({ ...updated, activeGroupId: null }) : updated
  return { ok: true, value: value as Kind }
}

export function setParticipantGroup<Kind extends Room>(
  room: Kind,
  actorId: string,
  targetId: string,
  groupId: string | null,
): RuleResult<Kind> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  if (actorId !== targetId && actorId !== room.facilitatorId) {
    return { ok: false, error: ERROR_CODE.forbidden }
  }
  const target = room.participants[targetId]
  if (!target) return { ok: false, error: ERROR_CODE.invalidPayload }
  if (groupId !== null && !room.groups.some(({ id }) => id === groupId)) {
    return { ok: false, error: ERROR_CODE.invalidPayload }
  }

  const participants = { ...room.participants, [targetId]: { ...target, groupId } }
  // A vote only counts for the group in turn, so leaving it takes the vote along.
  const leavesTurn =
    room.activeGroupId !== null &&
    target.groupId === room.activeGroupId &&
    groupId !== target.groupId
  if (!leavesTurn) return { ok: true, value: { ...room, participants } as Kind }
  const { [targetId]: _droppedVote, ...votes } = room.votes
  return { ok: true, value: { ...room, participants, votes } as Kind }
}

export function openGroupTurn<Kind extends Room>(
  room: Kind,
  actorId: string,
  groupId: string | null,
): RuleResult<Kind> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  if (actorId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  if (groupId !== null && !room.groups.some(({ id }) => id === groupId)) {
    return { ok: false, error: ERROR_CODE.invalidPayload }
  }
  if (groupId === room.activeGroupId) return { ok: true, value: room }
  return { ok: true, value: startVotingRound({ ...room, activeGroupId: groupId }) as Kind }
}

export function setTotalEnabled<Kind extends Room>(
  room: Kind,
  actorId: string,
  enabled: boolean,
): RuleResult<Kind> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  if (actorId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  return { ok: true, value: { ...room, totalEnabled: enabled } as Kind }
}

export function startNewCard<Kind extends Room>(room: Kind, actorId: string): RuleResult<Kind> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  if (actorId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  const value = startVotingRound({ ...room, groupResults: {}, activeGroupId: null })
  return { ok: true, value: value as Kind }
}
