import {
  type Deck,
  type DrinkKind,
  ERROR_CODE,
  isCardOfDeck,
  MAX_NAME_LENGTH,
  MAX_PARTICIPANTS_PER_ROOM,
  MAX_TIMER_SECONDS,
  MIN_TIMER_SECONDS,
  PHASE,
  ROOM_KIND,
} from '@sprintkit/shared'
import {
  ABSENT_PARTICIPANT_TTL_MS,
  EMPTY_ROOM_TTL_MS,
  FACILITATOR_ABSENCE_LIMIT_MS,
} from './constants.ts'
import { startVotingRound } from './group-rules.ts'
import { calculateResults, groupValueOf } from './results.ts'
import {
  isPokerRoom,
  type Participant,
  type PokerRoom,
  type RetroCard,
  type Room,
  type RuleResult,
} from './types.ts'

// Matches no participant id (those are UUIDs), so nobody can edit a card whose author was removed.
const ORPHANED_CARD_AUTHOR = 'removed-author'

export interface CreateRoomInput {
  roomId: string
  deck: Deck
  cards: readonly string[]
  facilitatorName: string
  facilitatorId: string
  facilitatorToken: string
  now: number
}

export interface JoinRoomInput {
  name: string
  token?: string
  participantId: string
  newToken: string
  now: number
}

export interface JoinOutcome<Kind extends Room = Room> {
  room: Kind
  participantId: string
  token: string
}

export function createRoom(input: CreateRoomInput): PokerRoom {
  const facilitator: Participant = {
    id: input.facilitatorId,
    token: input.facilitatorToken,
    name: input.facilitatorName,
    connected: true,
    joinedAt: input.now,
    avatarSeed: input.facilitatorId,
    disconnectedAt: null,
    signal: null,
    groupId: null,
  }
  return {
    id: input.roomId,
    kind: ROOM_KIND.poker,
    reactionsEnabled: true,
    throwsEnabled: true,
    cardNote: null,
    groups: [],
    activeGroupId: null,
    groupResults: {},
    history: [],
    totalEnabled: true,
    locked: false,
    bannedTokens: [],
    deck: input.deck,
    cards: [...input.cards],
    phase: PHASE.voting,
    revealsAt: null,
    round: 1,
    facilitatorId: facilitator.id,
    participants: { [facilitator.id]: facilitator },
    votes: {},
    timer: null,
    emptySince: null,
  }
}

// A known token restores the existing identity (and its vote); anything else joins as a new participant.
export function joinRoom<Kind extends Room>(
  room: Kind,
  input: JoinRoomInput,
): RuleResult<JoinOutcome<Kind>> {
  if (input.token && room.bannedTokens.includes(input.token)) {
    return { ok: false, error: ERROR_CODE.banned }
  }
  const returning = input.token
    ? Object.values(room.participants).find((participant) => participant.token === input.token)
    : undefined

  if (returning) {
    const reconnected: Participant = { ...returning, connected: true, disconnectedAt: null }
    return {
      ok: true,
      value: {
        room: {
          ...room,
          participants: { ...room.participants, [returning.id]: reconnected },
          emptySince: null,
        },
        participantId: returning.id,
        token: returning.token,
      },
    }
  }

  if (room.locked) return { ok: false, error: ERROR_CODE.roomLocked }

  const currentParticipants = Object.values(room.participants)
  // Disconnected people do not hold a seat: someone who lost their token would otherwise fill the room with ghosts.
  const connectedCount = currentParticipants.filter(({ connected }) => connected).length
  if (connectedCount >= MAX_PARTICIPANTS_PER_ROOM) {
    return { ok: false, error: ERROR_CODE.roomFull }
  }

  const newcomer: Participant = {
    id: input.participantId,
    token: input.newToken,
    name: makeNameUnique(
      input.name,
      currentParticipants.map((participant) => participant.name),
    ),
    connected: true,
    joinedAt: input.now,
    avatarSeed: input.participantId,
    disconnectedAt: null,
    signal: null,
    groupId: null,
  }
  return {
    ok: true,
    value: {
      room: {
        ...room,
        participants: { ...room.participants, [newcomer.id]: newcomer },
        emptySince: null,
      },
      participantId: newcomer.id,
      token: newcomer.token,
    },
  }
}

export function disconnectParticipant<Kind extends Room>(
  room: Kind,
  participantId: string,
  now: number,
): Kind {
  const participant = room.participants[participantId]
  if (!participant?.connected) return room

  const participants = {
    ...room.participants,
    [participantId]: { ...participant, connected: false, disconnectedAt: now },
  }
  const nobodyConnected = Object.values(participants).every(({ connected }) => !connected)
  const emptySince = nobodyConnected ? now : room.emptySince
  if (isPokerRoom(room)) return { ...room, participants, emptySince }

  // A closed tab never sends the clear, and whoever returns starts with an empty input, so the draft would stay as a ghost.
  const { [participantId]: _abandonedDraft, ...drafts } = room.drafts
  return { ...room, participants, emptySince, drafts }
}

export function castVote<Kind extends Room>(
  room: Kind,
  participantId: string,
  card: string | null,
): RuleResult<Kind> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  if (!room.participants[participantId]) return { ok: false, error: ERROR_CODE.forbidden }
  if (room.phase !== PHASE.voting) return { ok: false, error: ERROR_CODE.invalidPhase }
  if (groupsAreInUse(room) && !voterIsInTurn(room, participantId)) {
    return { ok: false, error: ERROR_CODE.forbidden }
  }

  if (card === null) {
    const { [participantId]: _removed, ...remainingVotes } = room.votes
    return { ok: true, value: { ...room, votes: remainingVotes } }
  }
  if (!isCardOfDeck(room.cards, card)) return { ok: false, error: ERROR_CODE.invalidPayload }
  return { ok: true, value: { ...room, votes: { ...room.votes, [participantId]: card } } }
}

export function revealRound<Kind extends Room>(
  room: Kind,
  participantId: string,
  hold: { now: number; holdMs: number },
): RuleResult<Kind> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  if (participantId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  if (room.phase !== PHASE.voting) return { ok: false, error: ERROR_CODE.invalidPhase }
  const revealsAt = hold.holdMs > 0 ? hold.now + hold.holdMs : null
  const revealed = { ...room, phase: PHASE.revealed, revealsAt, timer: null }
  if (!groupsAreInUse(room)) return { ok: true, value: revealed }
  if (room.activeGroupId === null) return { ok: false, error: ERROR_CODE.invalidPhase }

  const results = calculateResults(room.cards, room.votes)
  const groupResult = { results, value: groupValueOf(room.cards, results), final: null }
  const groupResults = { ...room.groupResults, [room.activeGroupId]: groupResult }
  return { ok: true, value: { ...revealed, groupResults } }
}

function groupsAreInUse(room: PokerRoom): boolean {
  return room.groups.length > 0
}

function voterIsInTurn(room: PokerRoom, participantId: string): boolean {
  const groupId = room.participants[participantId]?.groupId ?? null
  return room.activeGroupId !== null && groupId === room.activeGroupId
}

// A wake-up can fire a millisecond early; then nothing changes and the caller reschedules.
export function releaseRevealIfDue<Kind extends Room>(room: Kind, now: number): Kind {
  if (!isPokerRoom(room) || room.revealsAt === null || now < room.revealsAt) return room
  return { ...room, revealsAt: null }
}

// Allowed in any phase so the facilitator can also discard a round that is still open.
export function resetRound<Kind extends Room>(room: Kind, participantId: string): RuleResult<Kind> {
  if (!isPokerRoom(room)) return { ok: false, error: ERROR_CODE.wrongMode }
  if (participantId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  return { ok: true, value: startVotingRound(room) }
}

// Restarting while one is running simply replaces it, so "5 min" can be tapped again to start over.
export function startTimer<Kind extends Room>(
  room: Kind,
  participantId: string,
  seconds: number,
  now: number,
): RuleResult<Kind> {
  if (participantId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  // A poker round only times the voting; a retrospective timer runs in either stage.
  if (isPokerRoom(room) && room.phase !== PHASE.voting)
    return { ok: false, error: ERROR_CODE.invalidPhase }
  if (!Number.isInteger(seconds) || seconds < MIN_TIMER_SECONDS || seconds > MAX_TIMER_SECONDS) {
    return { ok: false, error: ERROR_CODE.invalidPayload }
  }
  const durationMs = seconds * 1000
  return { ok: true, value: { ...room, timer: { durationMs, endsAt: now + durationMs } } }
}

export function stopTimer<Kind extends Room>(room: Kind, participantId: string): RuleResult<Kind> {
  if (participantId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  return { ok: true, value: { ...room, timer: null } }
}

// Adds time to a timer that is still on the clock; the total stays within the same ceiling as a fresh start.
export function extendTimer<Kind extends Room>(
  room: Kind,
  participantId: string,
  seconds: number,
  now: number,
): RuleResult<Kind> {
  if (participantId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  if (!room.timer) return { ok: false, error: ERROR_CODE.invalidPhase }
  if (!Number.isInteger(seconds) || seconds < 1)
    return { ok: false, error: ERROR_CODE.invalidPayload }
  // An expired timer the maintenance sweep has not cleared yet restarts from now, not from the past.
  const endsAt = Math.max(room.timer.endsAt, now) + seconds * 1000
  const durationMs = endsAt - (room.timer.endsAt - room.timer.durationMs)
  if (durationMs > MAX_TIMER_SECONDS * 1000) return { ok: false, error: ERROR_CODE.invalidPayload }
  return { ok: true, value: { ...room, timer: { durationMs, endsAt } } }
}

// The timer only announces the end: it never reveals or locks voting, so the facilitator stays in charge.
export function expireTimerIfDue<Kind extends Room>(room: Kind, now: number): Kind {
  if (!room.timer || now < room.timer.endsAt) return room
  return { ...room, timer: null }
}

// The target must be someone present: handing the room to a person who left would leave it without a facilitator.
export function transferFacilitator<Kind extends Room>(
  room: Kind,
  participantId: string,
  targetId: string,
): RuleResult<Kind> {
  if (participantId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  const target = room.participants[targetId]
  if (!target?.connected || targetId === participantId)
    return { ok: false, error: ERROR_CODE.invalidPayload }
  return { ok: true, value: { ...room, facilitatorId: targetId } }
}

export function regenerateAvatar<Kind extends Room>(
  room: Kind,
  participantId: string,
  newSeed: string,
): RuleResult<Kind> {
  const participant = room.participants[participantId]
  if (!participant) return { ok: false, error: ERROR_CODE.forbidden }
  return {
    ok: true,
    value: {
      ...room,
      participants: {
        ...room.participants,
        [participantId]: { ...participant, avatarSeed: newSeed },
      },
    },
  }
}

export function setParticipantDrink<Kind extends Room>(
  room: Kind,
  participantId: string,
  drink: DrinkKind,
): RuleResult<Kind> {
  const participant = room.participants[participantId]
  if (!participant) return { ok: false, error: ERROR_CODE.forbidden }
  if (participant.drink === drink) return { ok: true, value: room }
  return {
    ok: true,
    value: {
      ...room,
      participants: { ...room.participants, [participantId]: { ...participant, drink } },
    },
  }
}

// Locking only stops newcomers: someone already in, or returning with their token, keeps their place.
export function setRoomLocked<Kind extends Room>(
  room: Kind,
  participantId: string,
  locked: boolean,
): RuleResult<Kind> {
  if (participantId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  return { ok: true, value: { ...room, locked } }
}

// The vote goes with the person, so a removed participant can no longer move the round's result.
export function removeParticipant<Kind extends Room>(
  room: Kind,
  participantId: string,
  targetId: string,
): RuleResult<Kind> {
  if (participantId !== room.facilitatorId) return { ok: false, error: ERROR_CODE.forbidden }
  const target = room.participants[targetId]
  if (!target || targetId === participantId) return { ok: false, error: ERROR_CODE.invalidPayload }

  const { [targetId]: _removedParticipant, ...participants } = room.participants
  const common = { participants, bannedTokens: [...room.bannedTokens, target.token] }

  if (isPokerRoom(room)) {
    const { [targetId]: _removedVote, ...votes } = room.votes
    return { ok: true, value: { ...room, ...common, votes } }
  }

  // Named cards go with the person. An anonymous one stays with its author cut off: deleting it in the same
  // broadcast that drops the name from the list would tell everyone it was theirs.
  // Their stickers on other cards get the same cut-off author, so they stay counted but can no longer be linked or removed.
  const orphanStickers = (card: RetroCard): RetroCard => ({
    ...card,
    stickers: card.stickers.map((sticker) =>
      sticker.authorId === targetId ? { ...sticker, authorId: ORPHANED_CARD_AUTHOR } : sticker,
    ),
  })
  const remainingCards = room.cards.flatMap((card) => {
    if (card.authorId !== targetId) return [orphanStickers(card)]
    return card.authorName === null
      ? [orphanStickers({ ...card, authorId: ORPHANED_CARD_AUTHOR })]
      : []
  })
  const remainingIds = new Set(remainingCards.map(({ id }) => id))
  // Their votes stay: dropping them in the same broadcast that drops the name would reveal which cards they voted for.
  const votes = Object.fromEntries(
    Object.entries(room.votes).map(([id, list]) => [
      id,
      list.filter((cardId) => remainingIds.has(cardId)),
    ]),
  )
  const { [targetId]: _removedDraft, ...drafts } = room.drafts
  return { ok: true, value: { ...room, ...common, cards: remainingCards, drafts, votes } }
}

function hasContributed(room: Room, participantId: string): boolean {
  if (isPokerRoom(room)) return participantId in room.votes
  return (
    room.cards.some(
      (card) =>
        card.authorId === participantId ||
        card.stickers.some((sticker) => sticker.authorId === participantId),
    ) || (room.votes[participantId]?.length ?? 0) > 0
  )
}

export function promoteFacilitatorIfAbsent<Kind extends Room>(room: Kind, now: number): Kind {
  const facilitator = room.participants[room.facilitatorId]
  if (!facilitator || facilitator.connected || facilitator.disconnectedAt === null) return room
  if (now - facilitator.disconnectedAt < FACILITATOR_ABSENCE_LIMIT_MS) return room

  const successor = Object.values(room.participants)
    .filter((participant) => participant.connected)
    .sort((first, second) => first.joinedAt - second.joinedAt)[0]
  return successor ? { ...room, facilitatorId: successor.id } : room
}

// Keeps the facilitator and anyone who voted or posted: removing them would change the round's result.
export function pruneAbsentParticipants<Kind extends Room>(room: Kind, now: number): Kind {
  const kept = Object.entries(room.participants).filter(([id, participant]) => {
    if (participant.connected || participant.disconnectedAt === null) return true
    if (id === room.facilitatorId || hasContributed(room, id)) return true
    return now - participant.disconnectedAt < ABSENT_PARTICIPANT_TTL_MS
  })
  if (kept.length === Object.keys(room.participants).length) return room

  const participants = Object.fromEntries(kept)
  if (isPokerRoom(room)) return { ...room, participants }
  // A draft has no author left to finish or clear it, so it would stay on everyone's screen.
  const drafts = Object.fromEntries(
    Object.entries(room.drafts).filter(([id]) => id in participants),
  )
  return { ...room, participants, drafts }
}

export function isRoomExpired(room: Room, now: number): boolean {
  return room.emptySince !== null && now - room.emptySince >= EMPTY_ROOM_TTL_MS
}

function makeNameUnique(name: string, takenNames: string[]): string {
  const taken = new Set(takenNames.map((takenName) => takenName.toLowerCase()))
  if (!taken.has(name.toLowerCase())) return name

  for (let suffix = 2; ; suffix++) {
    const tail = ` ${suffix}`
    const candidate = name.slice(0, MAX_NAME_LENGTH - tail.length).trimEnd() + tail
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
}
