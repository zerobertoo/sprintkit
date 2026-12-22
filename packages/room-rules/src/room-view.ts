import {
  type BaseParticipantView,
  type GroupResultView,
  type ParticipantView,
  PHASE,
  type PokerRoomView,
  RETRO_STICKER_KINDS,
  type RetroRoomView,
  type RetroSong,
  ROOM_KIND,
  type RoomView,
  type TimerView,
} from '@sprintkit/shared'
import { calculateResults, effectiveGroupValue, sumGroupValues } from './results.ts'
import {
  isPokerRoom,
  type PokerRoom,
  type RetroRoom,
  type Room,
  type StoredRetroSong,
} from './types.ts'

function songViewOf(song: StoredRetroSong, now: number): RetroSong {
  const { positionUpdatedAt, ...shared } = song
  const elapsed = song.playing ? Math.max(0, now - positionUpdatedAt) : 0
  return { ...shared, positionMs: song.positionMs + elapsed }
}

function sortedBaseParticipants(room: Room): BaseParticipantView[] {
  return Object.values(room.participants)
    .sort((first, second) => first.joinedAt - second.joinedAt)
    .map((participant) => ({
      id: participant.id,
      name: participant.name,
      connected: participant.connected,
      joinedAt: participant.joinedAt,
      avatarSeed: participant.avatarSeed,
    }))
}

function timerViewOf(room: Room, now: number): TimerView | null {
  return room.timer ? { ...room.timer, serverNow: now } : null
}

// The group in turn only shows a result once revealed: while voting or held, an old value must not look current and the hold must not leak.
function shownGroupResultsOf(room: PokerRoom, revealed: boolean): GroupResultView[] {
  return room.groups.flatMap(({ id }) => {
    const stored = room.groupResults[id]
    if (!stored || (id === room.activeGroupId && !revealed)) return []
    return [
      {
        groupId: id,
        results: stored.results,
        proposal: stored.value,
        final: stored.final,
        value: effectiveGroupValue(stored),
      },
    ]
  })
}

function groupTotalOf(room: PokerRoom, shown: GroupResultView[]): number | null {
  if (!room.totalEnabled || room.groups.length === 0) return null
  return sumGroupValues(
    room.groups.map(({ id }) => shown.find(({ groupId }) => groupId === id)?.value ?? null),
  )
}

function toPokerRoomView(room: PokerRoom, viewerId: string, now: number): PokerRoomView {
  const participants: ParticipantView[] = sortedBaseParticipants(room).map((participant) => ({
    ...participant,
    hasVoted: participant.id in room.votes,
    signal: room.participants[participant.id]?.signal ?? null,
    groupId: room.participants[participant.id]?.groupId ?? null,
    ...(room.participants[participant.id]?.drink && {
      drink: room.participants[participant.id]?.drink,
    }),
  }))

  const revealHeld = room.revealsAt !== null && now < room.revealsAt
  const revealed = room.phase !== PHASE.voting && !revealHeld
  const groupResults = shownGroupResultsOf(room, revealed)

  const base = {
    id: room.id,
    kind: ROOM_KIND.poker,
    locked: room.locked,
    deck: room.deck,
    cards: room.cards,
    round: room.round,
    reactionsEnabled: room.reactionsEnabled,
    throwsEnabled: room.throwsEnabled,
    cardNote: room.cardNote,
    facilitatorId: room.facilitatorId,
    participants,
    viewerId,
    viewerVote: room.votes[viewerId] ?? null,
    timer: timerViewOf(room, now),
    groups: room.groups,
    activeGroupId: room.activeGroupId,
    groupResults,
    totalEnabled: room.totalEnabled,
    groupTotal: groupTotalOf(room, groupResults),
    history: room.history,
  }

  if (room.phase === PHASE.voting) return { ...base, phase: PHASE.voting }
  if (revealHeld && room.revealsAt !== null) {
    return { ...base, phase: PHASE.revealing, reveal: { endsAt: room.revealsAt, serverNow: now } }
  }
  return {
    ...base,
    phase: PHASE.revealed,
    votes: { ...room.votes },
    results: calculateResults(room.cards, room.votes),
  }
}

// authorId is never copied: an anonymous card carries no trace of who wrote it, only the viewer's own "mine" flag.
function toRetroRoomView(room: RetroRoom, viewerId: string, now: number): RetroRoomView {
  const voteCounts = new Map<string, number>()
  for (const voted of Object.values(room.votes)) {
    for (const cardId of voted) voteCounts.set(cardId, (voteCounts.get(cardId) ?? 0) + 1)
  }
  const viewerVotes = new Set(room.votes[viewerId] ?? [])

  const cards = [...room.cards]
    .sort(
      (first, second) => first.createdAt - second.createdAt || first.id.localeCompare(second.id),
    )
    .map((card) => ({
      id: card.id,
      column: card.column,
      text: card.text,
      authorName: card.authorName,
      mine: card.authorId === viewerId,
      voteCount: voteCounts.get(card.id) ?? 0,
      voted: viewerVotes.has(card.id),
      stickers: RETRO_STICKER_KINDS.flatMap((kind) => {
        const pasted = card.stickers.filter((sticker) => sticker.kind === kind)
        if (pasted.length === 0) return []
        return [
          {
            kind,
            count: pasted.length,
            mine: pasted.some(({ authorId }) => authorId === viewerId),
          },
        ]
      }),
    }))

  // A draft is only shown once it has text, and only for a column that still exists; the participant id never leaves.
  const columnIds = new Set(room.columns.map(({ id }) => id))
  const drafts = Object.entries(room.drafts)
    .filter(([, draft]) => draft.text.trim().length > 0 && columnIds.has(draft.column))
    .sort(([, first], [, second]) => first.id.localeCompare(second.id))
    .map(([authorId, draft]) => ({
      id: draft.id,
      column: draft.column,
      text: draft.text,
      authorName: draft.anonymous ? null : (room.participants[authorId]?.name ?? null),
      mine: authorId === viewerId,
    }))

  return {
    id: room.id,
    kind: ROOM_KIND.retro,
    throwsEnabled: room.throwsEnabled,
    actionItems: room.actionItems.map(({ id, problem, action, ownerId, done, creatorId }) => ({
      id,
      problem,
      action,
      ownerId,
      done,
      mine: creatorId === viewerId,
    })),
    locked: room.locked,
    facilitatorId: room.facilitatorId,
    viewerId,
    timer: timerViewOf(room, now),
    participants: sortedBaseParticipants(room),
    stage: room.stage,
    columns: room.columns,
    cards,
    drafts,
    song: room.song && songViewOf(room.song, now),
  }
}

// The only place a Room becomes something a client may see: no tokens, no vote values before the reveal, no anonymous authors.
export function toRoomView(room: PokerRoom, viewerId: string, now: number): PokerRoomView
export function toRoomView(room: RetroRoom, viewerId: string, now: number): RetroRoomView
export function toRoomView(room: Room, viewerId: string, now: number): RoomView
export function toRoomView(room: Room, viewerId: string, now: number): RoomView {
  return isPokerRoom(room)
    ? toPokerRoomView(room, viewerId, now)
    : toRetroRoomView(room, viewerId, now)
}
