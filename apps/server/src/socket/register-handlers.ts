import {
  addRetroActionItem,
  addRetroCard,
  addRetroColumn,
  castVote,
  clearRetroDraft,
  createRetroRoom,
  createRoom,
  deleteRetroActionItem,
  deleteRetroCard,
  disconnectParticipant,
  editRetroCard,
  expireTimerIfDue,
  extendTimer,
  isPokerRoom,
  joinRoom,
  moveRetroColumn,
  openGroupTurn,
  type Room,
  type RuleResult,
  regenerateAvatar,
  releaseRevealIfDue,
  removeParticipant,
  removeRetroColumn,
  renameRetroColumn,
  resetRound,
  resolveReaction,
  resolveRetroThrow,
  resolveThrow,
  revealRound,
  setCardNote,
  setGroupFinal,
  setGroups,
  setParticipantDrink,
  setParticipantGroup,
  setParticipantSignal,
  setReactionsEnabled,
  setRetroCardVisibility,
  setRetroColumnTone,
  setRetroSong,
  setRetroSongPlayback,
  setRetroStage,
  setRetroSticker,
  setRetroThrowsEnabled,
  setRoomLocked,
  setThrowsEnabled,
  setTotalEnabled,
  startNewCard,
  startTimer,
  stopTimer,
  transferFacilitator,
  updateRetroActionItem,
  updateRetroDraft,
  voteRetroCard,
} from '@sprintkit/room-rules'
import {
  type Ack,
  addRetroActionItemPayloadSchema,
  addRetroCardPayloadSchema,
  addRetroColumnPayloadSchema,
  type CreateRoomPayload,
  CUSTOM_DECK,
  castVotePayloadSchema,
  clearRetroDraftPayloadSchema,
  createRoomPayloadSchema,
  DECK_CARDS,
  deleteRetroActionItemPayloadSchema,
  deleteRetroCardPayloadSchema,
  ERROR_CODE,
  type ErrorCode,
  editRetroCardPayloadSchema,
  extendTimerPayloadSchema,
  joinRoomPayloadSchema,
  lockRoomPayloadSchema,
  moveRetroColumnPayloadSchema,
  type RetroColumnTone,
  type RetroThrowPayload,
  ROOM_KIND,
  removeParticipantPayloadSchema,
  removeRetroColumnPayloadSchema,
  renameRetroColumnPayloadSchema,
  retroThrowPayloadSchema,
  type SendReactionPayload,
  type SendThrowPayload,
  type Session,
  sendReactionPayloadSchema,
  sendThrowPayloadSchema,
  setCardNotePayloadSchema,
  setDrinkPayloadSchema,
  setGroupFinalPayloadSchema,
  setGroupsPayloadSchema,
  setGroupTurnPayloadSchema,
  setParticipantGroupPayloadSchema,
  setReactionsEnabledPayloadSchema,
  setRetroCardVisibilityPayloadSchema,
  setRetroColumnTonePayloadSchema,
  setRetroSongPayloadSchema,
  setRetroSongPlaybackPayloadSchema,
  setRetroStagePayloadSchema,
  setRetroStickerPayloadSchema,
  setRetroThrowsEnabledPayloadSchema,
  setSignalPayloadSchema,
  setThrowsEnabledPayloadSchema,
  setTotalEnabledPayloadSchema,
  startTimerPayloadSchema,
  THROW_AIM,
  type ThrowThrownEvent,
  transferFacilitatorPayloadSchema,
  updateRetroActionItemPayloadSchema,
  updateRetroDraftPayloadSchema,
  voteRetroCardPayloadSchema,
} from '@sprintkit/shared'
import { isAccessCodeValid } from '../access-code.ts'
import { clientAddressFrom } from '../client-address.ts'
import { broadcastRoomState } from './broadcast.ts'
import type { PokerSocket, SocketDependencies } from './types.ts'

const fail = (error: ErrorCode) => ({ ok: false, error }) as const

// Only for clients that send no titles (tests, old clients); the web app always sends its own, translated.
const DEFAULT_RETRO_COLUMNS: { title: string; tone: RetroColumnTone }[] = [
  { title: 'Went well', tone: 'positive' },
  { title: 'Could improve', tone: 'negative' },
]

function clientAddressOf({ handshake }: PokerSocket): string {
  return clientAddressFrom(handshake.address, handshake.headers['x-forwarded-for'])
}

export function registerSocketHandlers(dependencies: SocketDependencies): void {
  const { io, store, mutex, timers, logger, now, limits, revealHoldMs, wallPictures } = dependencies
  // The session is only set after async work, so a second create/join on the same socket must be refused meanwhile.
  const socketsEntering = new WeakSet<PokerSocket>()

  // Every state change goes through here, so the room's end-of-timer wake-up always matches what clients were told.
  async function publish(room: Room): Promise<void> {
    if (room.timer) {
      const delay = Math.max(0, room.timer.endsAt - now())
      timers.schedule(room.id, delay, () => {
        expireTimer(room.id).catch((error: unknown) => {
          logger.error({ err: error }, 'Failed to expire the round timer')
        })
      })
    } else if (isPokerRoom(room) && room.revealsAt !== null && room.revealsAt > now()) {
      timers.schedule(room.id, room.revealsAt - now(), () => {
        releaseHeldVotes(room.id).catch((error: unknown) => {
          logger.error({ err: error }, 'Failed to release the votes after the reveal countdown')
        })
      })
    } else {
      timers.cancel(room.id)
    }
    await broadcastRoomState(io, room, now)
  }

  async function releaseHeldVotes(roomId: string): Promise<void> {
    await mutex.run(roomId, async () => {
      const room = await store.get(roomId)
      if (!room) return
      const released = releaseRevealIfDue(room, now())
      if (released !== room) await store.save(released)
      // Still held when the wake-up fired early: publishing schedules the next one.
      await publish(released)
    })
  }

  async function expireTimer(roomId: string): Promise<void> {
    await mutex.run(roomId, async () => {
      const room = await store.get(roomId)
      if (!room) return
      const updated = expireTimerIfDue(room, now())
      if (updated === room) return
      await store.save(updated)
      await publish(updated)
    })
  }

  async function enterOnce(
    socket: PokerSocket,
    enter: () => Promise<Ack<Session>>,
  ): Promise<Ack<Session>> {
    if (socket.data.session || socketsEntering.has(socket)) return fail(ERROR_CODE.forbidden)
    socketsEntering.add(socket)
    try {
      return await enter()
    } finally {
      socketsEntering.delete(socket)
    }
  }

  async function createRoomForSocket(socket: PokerSocket, payload: unknown): Promise<Ack<Session>> {
    const parsed = createRoomPayloadSchema.safeParse(payload)
    if (!parsed.success) return fail(ERROR_CODE.invalidPayload)

    // Before the access code, so that guessing it spends the same budget as creating rooms.
    if (!limits.createRoomLimiter.allow(clientAddressOf(socket)))
      return fail(ERROR_CODE.rateLimited)
    if (limits.accessCode && !isAccessCodeValid(limits.accessCode, parsed.data.accessCode)) {
      return fail(ERROR_CODE.unauthorized)
    }
    // Counted after the rate check on purpose: a flood must not be able to read the room total from the error.
    if ((await store.list()).length >= limits.maxRooms) return fail(ERROR_CODE.rateLimited)

    return enterOnce(socket, () => createAndAttach(socket, parsed.data))
  }

  async function createAndAttach(
    socket: PokerSocket,
    payload: CreateRoomPayload,
  ): Promise<Ack<Session>> {
    const identity = {
      roomId: dependencies.newRoomId(),
      facilitatorName: payload.name,
      facilitatorId: dependencies.newParticipantId(),
      facilitatorToken: dependencies.newToken(),
      now: now(),
    }
    const room: Room =
      payload.kind === ROOM_KIND.retro
        ? createRetroRoom({
            ...identity,
            columns: (payload.columns ?? DEFAULT_RETRO_COLUMNS).map(({ title, tone }) => ({
              id: dependencies.newParticipantId(),
              title,
              tone,
            })),
          })
        : createRoom({
            ...identity,
            // The schema guarantees a deck for every poker room.
            deck: payload.deck ?? 'fibonacci',
            cards:
              payload.deck === CUSTOM_DECK
                ? (payload.customCards ?? [])
                : DECK_CARDS[payload.deck ?? 'fibonacci'],
          })
    await store.save(room)
    // The room id is the secret behind the link, so logs only carry counts.
    logger.info({ kind: room.kind, roomsAlive: (await store.list()).length }, 'Room created')

    const facilitator = room.participants[room.facilitatorId]
    if (!facilitator) throw new Error('Created room has no facilitator')
    return attachSocket(socket, room, facilitator.id, facilitator.token)
  }

  async function joinRoomForSocket(socket: PokerSocket, payload: unknown): Promise<Ack<Session>> {
    const parsed = joinRoomPayloadSchema.safeParse(payload)
    if (!parsed.success) return fail(ERROR_CODE.invalidPayload)

    const { roomId, name, token } = parsed.data
    return enterOnce(socket, () =>
      mutex.run(roomId, async () => {
        const room = await store.get(roomId)
        if (!room) return fail(ERROR_CODE.roomNotFound)

        const outcome = joinRoom(room, {
          name,
          token,
          participantId: dependencies.newParticipantId(),
          newToken: dependencies.newToken(),
          now: now(),
        })
        if (!outcome.ok) return fail(outcome.error)

        await store.save(outcome.value.room)
        return attachSocket(
          socket,
          outcome.value.room,
          outcome.value.participantId,
          outcome.value.token,
        )
      }),
    )
  }

  async function attachSocket(
    socket: PokerSocket,
    room: Room,
    participantId: string,
    token: string,
  ): Promise<Ack<Session>> {
    socket.data.session = { roomId: room.id, participantId }
    await socket.join(room.id)

    // The socket may have dropped while this join was queued; its disconnect ran before it had a session.
    if (!socket.connected) {
      const left = disconnectParticipant(room, participantId, now())
      await store.save(left)
      await publish(left)
      return fail(ERROR_CODE.forbidden)
    }

    await publish(room)
    return { ok: true, data: { roomId: room.id, participantId, token } }
  }

  async function applyRule(
    socket: PokerSocket,
    rule: (room: Room, participantId: string) => RuleResult<Room>,
  ): Promise<Ack> {
    const session = socket.data.session
    if (!session) return fail(ERROR_CODE.forbidden)

    return mutex.run(session.roomId, async () => {
      const room = await store.get(session.roomId)
      if (!room) return fail(ERROR_CODE.roomNotFound)

      const result = rule(room, session.participantId)
      if (!result.ok) return fail(result.error)
      // A rule that changed nothing must not make the whole room receive the same state again.
      if (result.value === room) return { ok: true }

      await store.save(result.value)
      await publish(result.value)
      return { ok: true }
    })
  }

  // Outside the room lock: downloading takes seconds, and no room state changes.
  async function refreshWallPictures(socket: PokerSocket): Promise<Ack> {
    const session = socket.data.session
    if (!session) return fail(ERROR_CODE.forbidden)
    const room = await store.get(session.roomId)
    if (!room) return fail(ERROR_CODE.roomNotFound)
    if (!isPokerRoom(room)) return fail(ERROR_CODE.wrongMode)
    if (room.facilitatorId !== session.participantId) return fail(ERROR_CODE.forbidden)

    const outcome = await wallPictures.refresh()
    if (!outcome.ok) return fail(outcome.error)
    io.emit('wall-pictures:changed', { edition: outcome.edition })
    return { ok: true }
  }

  // A throw is only relayed: nothing is saved, published as state or logged, so the thrower cannot be recovered later.
  async function relayThrow(socket: PokerSocket, payload: RetroThrowPayload): Promise<Ack> {
    const session = socket.data.session
    if (!session) return fail(ERROR_CODE.forbidden)

    // Under the room lock, so a throw cannot slip out after the facilitator switched throws off or removed the thrower.
    return mutex.run(session.roomId, async () => {
      const room = await store.get(session.roomId)
      if (!room) return fail(ERROR_CODE.roomNotFound)
      const resolved = resolveRetroThrow(room, session.participantId, payload.named)
      if (!resolved.ok) return fail(resolved.error)

      const personKey = `${session.roomId}:${session.participantId}`
      const allowed =
        limits.throwCooldownLimiter.allow(personKey) &&
        limits.throwMinuteLimiter.allow(personKey) &&
        limits.roomThrowLimiter.allow(session.roomId)
      if (!allowed) return fail(ERROR_CODE.rateLimited)

      const event = {
        id: dependencies.newToken(),
        kind: payload.kind,
        from: payload.from,
        to: payload.to,
        authorName: resolved.value.authorName,
      }
      // Like the room state, only to connections that still belong to a participant (a removed one may linger for a moment).
      for (const other of await io.in(room.id).fetchSockets()) {
        const otherSession = other.data.session
        if (otherSession && room.participants[otherSession.participantId]) {
          other.emit('retro:thrown', event)
        }
      }
      return { ok: true } as const
    })
  }

  // A reaction is only relayed: nothing is saved or logged, and a late joiner never sees it.
  async function relayReaction(socket: PokerSocket, payload: SendReactionPayload): Promise<Ack> {
    const session = socket.data.session
    if (!session) return fail(ERROR_CODE.forbidden)

    // Under the room lock, so a reaction cannot slip out after the facilitator switched them off or removed the sender.
    return mutex.run(session.roomId, async () => {
      const room = await store.get(session.roomId)
      if (!room) return fail(ERROR_CODE.roomNotFound)
      const resolved = resolveReaction(room, session.participantId)
      if (!resolved.ok) return fail(resolved.error)

      const personKey = `${session.roomId}:${session.participantId}`
      const allowed =
        limits.reactionCooldownLimiter.allow(personKey) &&
        limits.reactionMinuteLimiter.allow(personKey) &&
        limits.roomReactionLimiter.allow(session.roomId)
      if (!allowed) return fail(ERROR_CODE.rateLimited)

      const event = {
        id: dependencies.newToken(),
        participantId: resolved.value.participantId,
        kind: payload.kind,
      }
      for (const other of await io.in(room.id).fetchSockets()) {
        const otherSession = other.data.session
        if (otherSession && room.participants[otherSession.participantId]) {
          other.emit('reaction:sent', event)
        }
      }
      return { ok: true } as const
    })
  }

  // A poker throw is only relayed: nothing is saved or logged, and a late joiner never sees it. The event carries
  // no sender id and no origin, so a throw cannot be traced back to anyone.
  async function relayPokerThrow(socket: PokerSocket, payload: SendThrowPayload): Promise<Ack> {
    const session = socket.data.session
    if (!session) return fail(ERROR_CODE.forbidden)

    // Under the room lock, so a throw cannot slip out after the facilitator switched throws off or removed the thrower or the target.
    return mutex.run(session.roomId, async () => {
      const room = await store.get(session.roomId)
      if (!room) return fail(ERROR_CODE.roomNotFound)
      const resolved = resolveThrow(room, session.participantId, payload)
      if (!resolved.ok) return fail(resolved.error)

      const personKey = `${session.roomId}:${session.participantId}`
      const allowed =
        limits.throwCooldownLimiter.allow(personKey) &&
        limits.throwMinuteLimiter.allow(personKey) &&
        limits.roomThrowLimiter.allow(session.roomId)
      if (!allowed) return fail(ERROR_CODE.rateLimited)
      // Spent last, so a throw refused for another reason never uses up someone's budget of being a target.
      if (
        payload.aim.type === THROW_AIM.seat &&
        !limits.seatThrowTargetLimiter.allow(`${session.roomId}:${payload.aim.participantId}`)
      ) {
        return fail(ERROR_CODE.rateLimited)
      }

      const event: ThrowThrownEvent = {
        id: dependencies.newToken(),
        kind: payload.kind,
        aim: payload.aim,
      }
      for (const other of await io.in(room.id).fetchSockets()) {
        const otherSession = other.data.session
        if (otherSession && room.participants[otherSession.participantId]) {
          other.emit('throw:thrown', event)
        }
      }
      return { ok: true } as const
    })
  }

  // The removed person's connections are closed before the new state goes out, so they never see it.
  async function removeParticipantForSocket(socket: PokerSocket, targetId: string): Promise<Ack> {
    const session = socket.data.session
    if (!session) return fail(ERROR_CODE.forbidden)

    return mutex.run(session.roomId, async () => {
      const room = await store.get(session.roomId)
      if (!room) return fail(ERROR_CODE.roomNotFound)

      const result = removeParticipant(room, session.participantId, targetId)
      if (!result.ok) return fail(result.error)

      await store.save(result.value)
      for (const other of await io.in(room.id).fetchSockets()) {
        if (other.data.session?.participantId !== targetId) continue
        other.emit('room:removed')
        other.disconnect(true)
      }
      await publish(result.value)
      return { ok: true }
    })
  }

  async function releaseSocket(socket: PokerSocket): Promise<void> {
    const session = socket.data.session
    if (!session) return

    await mutex.run(session.roomId, async () => {
      // The same participant may have another tab open; only the last socket marks them disconnected.
      const remaining = await io.in(session.roomId).fetchSockets()
      if (remaining.some((other) => other.data.session?.participantId === session.participantId)) {
        return
      }

      const room = await store.get(session.roomId)
      if (!room) return
      const updated = disconnectParticipant(room, session.participantId, now())
      if (updated === room) return

      await store.save(updated)
      await publish(updated)
    })
  }

  // Never lets a thrown error escape: an unhandled rejection would take the whole server down.
  function respond<Result extends Ack<Session> | Ack>(
    ack: unknown,
    work: () => Promise<Result>,
  ): void {
    if (typeof ack !== 'function') return
    work().then(
      (result) => ack(result),
      (error: unknown) => {
        logger.error({ err: error }, 'Socket handler failed')
        ack(fail(ERROR_CODE.invalidPayload))
      },
    )
  }

  io.on('connection', (socket) => {
    // also covers whoever was away when the pictures changed
    void wallPictures
      .status()
      .then(({ edition }) => socket.emit('wall-pictures:changed', { edition }))
    // One flooding socket must not be able to make the server broadcast without limit.
    const throttled = <Result extends Ack<Session> | Ack>(work: () => Promise<Result>) =>
      limits.eventLimiter.allow(socket.id) ? work : async () => fail(ERROR_CODE.rateLimited)
    // Typing sends many small updates, so drafts have their own budget and never eat the one above.
    const throttledDraft = <Result extends Ack<Session> | Ack>(work: () => Promise<Result>) =>
      limits.draftLimiter.allow(socket.id) ? work : async () => fail(ERROR_CODE.rateLimited)

    socket.on('room:create', (payload, ack) =>
      respond(
        ack,
        throttled(() => createRoomForSocket(socket, payload)),
      ),
    )
    socket.on('room:join', (payload, ack) =>
      respond(
        ack,
        throttled(() => joinRoomForSocket(socket, payload)),
      ),
    )
    socket.on('vote:cast', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = castVotePayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            castVote(room, participantId, parsed.data.card),
          )
        }),
      ),
    )
    socket.on('round:reveal', (ack) =>
      respond(
        ack,
        throttled(() =>
          applyRule(socket, (room, participantId) =>
            revealRound(room, participantId, { now: now(), holdMs: revealHoldMs }),
          ),
        ),
      ),
    )
    socket.on('round:reset', (ack) =>
      respond(
        ack,
        throttled(() => applyRule(socket, resetRound)),
      ),
    )
    socket.on('timer:start', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = startTimerPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            startTimer(room, participantId, parsed.data.seconds, now()),
          )
        }),
      ),
    )
    socket.on('timer:extend', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = extendTimerPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            extendTimer(room, participantId, parsed.data.seconds, now()),
          )
        }),
      ),
    )
    socket.on('timer:stop', (ack) =>
      respond(
        ack,
        throttled(() => applyRule(socket, stopTimer)),
      ),
    )
    socket.on('facilitator:transfer', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = transferFacilitatorPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            transferFacilitator(room, participantId, parsed.data.participantId),
          )
        }),
      ),
    )
    socket.on('retro:card:add', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = addRetroCardPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            addRetroCard(room, participantId, {
              cardId: dependencies.newParticipantId(),
              column: parsed.data.column,
              text: parsed.data.text,
              anonymous: parsed.data.anonymous,
              now: now(),
            }),
          )
        }),
      ),
    )
    socket.on('retro:card:edit', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = editRetroCardPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            editRetroCard(room, participantId, parsed.data.cardId, parsed.data.text),
          )
        }),
      ),
    )
    socket.on('retro:card:delete', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = deleteRetroCardPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            deleteRetroCard(room, participantId, parsed.data.cardId),
          )
        }),
      ),
    )
    socket.on('retro:draft:update', (payload, ack) =>
      respond(
        ack,
        throttledDraft(async () => {
          const parsed = updateRetroDraftPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            updateRetroDraft(room, participantId, {
              draftId: dependencies.newParticipantId(),
              column: parsed.data.column,
              text: parsed.data.text,
              anonymous: parsed.data.anonymous,
            }),
          )
        }),
      ),
    )
    socket.on('retro:draft:clear', (payload, ack) =>
      respond(
        ack,
        throttledDraft(async () => {
          const parsed = clearRetroDraftPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            clearRetroDraft(room, participantId, parsed.data.column),
          )
        }),
      ),
    )
    socket.on('retro:card:visibility', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setRetroCardVisibilityPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setRetroCardVisibility(room, participantId, parsed.data.cardId, parsed.data.anonymous),
          )
        }),
      ),
    )
    socket.on('retro:sticker:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setRetroStickerPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setRetroSticker(room, participantId, parsed.data),
          )
        }),
      ),
    )
    socket.on('retro:throws:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setRetroThrowsEnabledPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setRetroThrowsEnabled(room, participantId, parsed.data.enabled),
          )
        }),
      ),
    )
    socket.on('retro:throw', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = retroThrowPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return relayThrow(socket, parsed.data)
        }),
      ),
    )
    socket.on('retro:column:add', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = addRetroColumnPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            addRetroColumn(room, participantId, {
              columnId: dependencies.newParticipantId(),
              title: parsed.data.title,
              tone: parsed.data.tone,
            }),
          )
        }),
      ),
    )
    socket.on('retro:column:rename', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = renameRetroColumnPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            renameRetroColumn(room, participantId, parsed.data.columnId, parsed.data.title),
          )
        }),
      ),
    )
    socket.on('retro:column:move', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = moveRetroColumnPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            moveRetroColumn(room, participantId, parsed.data.columnId, parsed.data.toIndex),
          )
        }),
      ),
    )
    socket.on('retro:column:tone', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setRetroColumnTonePayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setRetroColumnTone(room, participantId, parsed.data.columnId, parsed.data.tone),
          )
        }),
      ),
    )
    socket.on('retro:column:remove', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = removeRetroColumnPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            removeRetroColumn(room, participantId, parsed.data.columnId),
          )
        }),
      ),
    )
    socket.on('retro:stage:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setRetroStagePayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setRetroStage(room, participantId, parsed.data.stage),
          )
        }),
      ),
    )
    socket.on('retro:song:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setRetroSongPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setRetroSong(room, participantId, parsed.data),
          )
        }),
      ),
    )
    socket.on('retro:song:playback', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setRetroSongPlaybackPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setRetroSongPlayback(room, participantId, parsed.data, now()),
          )
        }),
      ),
    )
    socket.on('retro:action:add', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = addRetroActionItemPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            addRetroActionItem(room, participantId, {
              ...parsed.data,
              id: dependencies.newParticipantId(),
            }),
          )
        }),
      ),
    )
    socket.on('retro:action:update', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = updateRetroActionItemPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            updateRetroActionItem(room, participantId, parsed.data),
          )
        }),
      ),
    )
    socket.on('retro:action:delete', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = deleteRetroActionItemPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            deleteRetroActionItem(room, participantId, parsed.data.id),
          )
        }),
      ),
    )
    socket.on('retro:vote', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = voteRetroCardPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            voteRetroCard(room, participantId, parsed.data.cardId, parsed.data.voted),
          )
        }),
      ),
    )
    socket.on('participant:remove', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = removeParticipantPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return removeParticipantForSocket(socket, parsed.data.participantId)
        }),
      ),
    )
    socket.on('wall-pictures:refresh', (ack) =>
      respond(
        ack,
        throttled(() => refreshWallPictures(socket)),
      ),
    )
    socket.on('room:lock', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = lockRoomPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setRoomLocked(room, participantId, parsed.data.locked),
          )
        }),
      ),
    )
    socket.on('participant:avatar:regenerate', (ack) =>
      respond(
        ack,
        throttled(() =>
          applyRule(socket, (room, participantId) =>
            regenerateAvatar(room, participantId, dependencies.newParticipantId()),
          ),
        ),
      ),
    )
    socket.on('participant:drink:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setDrinkPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            isPokerRoom(room)
              ? setParticipantDrink(room, participantId, parsed.data.drink)
              : { ok: false, error: ERROR_CODE.forbidden },
          )
        }),
      ),
    )
    socket.on('reaction:send', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = sendReactionPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return relayReaction(socket, parsed.data)
        }),
      ),
    )
    socket.on('throw:send', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = sendThrowPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return relayPokerThrow(socket, parsed.data)
        }),
      ),
    )
    socket.on('throws:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setThrowsEnabledPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setThrowsEnabled(room, participantId, parsed.data.enabled),
          )
        }),
      ),
    )
    socket.on('signal:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setSignalPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          const session = socket.data.session
          if (
            session &&
            !limits.signalCooldownLimiter.allow(`${session.roomId}:${session.participantId}`)
          ) {
            return fail(ERROR_CODE.rateLimited)
          }
          return applyRule(socket, (room, participantId) =>
            setParticipantSignal(room, participantId, parsed.data.signal),
          )
        }),
      ),
    )
    socket.on('reactions:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setReactionsEnabledPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setReactionsEnabled(room, participantId, parsed.data.enabled),
          )
        }),
      ),
    )
    socket.on('card-note:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setCardNotePayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setCardNote(room, participantId, parsed.data.note),
          )
        }),
      ),
    )
    socket.on('groups:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setGroupsPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setGroups(room, participantId, parsed.data.groups, dependencies.newParticipantId),
          )
        }),
      ),
    )
    socket.on('participant:group:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setParticipantGroupPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setParticipantGroup(
              room,
              participantId,
              parsed.data.participantId ?? participantId,
              parsed.data.groupId,
            ),
          )
        }),
      ),
    )
    socket.on('group:turn:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setGroupTurnPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            openGroupTurn(room, participantId, parsed.data.groupId),
          )
        }),
      ),
    )
    socket.on('total:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setTotalEnabledPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setTotalEnabled(room, participantId, parsed.data.enabled),
          )
        }),
      ),
    )
    socket.on('group:final:set', (payload, ack) =>
      respond(
        ack,
        throttled(async () => {
          const parsed = setGroupFinalPayloadSchema.safeParse(payload)
          if (!parsed.success) return fail(ERROR_CODE.invalidPayload)
          return applyRule(socket, (room, participantId) =>
            setGroupFinal(room, participantId, parsed.data.groupId, parsed.data.card),
          )
        }),
      ),
    )
    socket.on('card:next', (ack) =>
      respond(
        ack,
        throttled(() =>
          applyRule(socket, (room, participantId) =>
            startNewCard(room, participantId, dependencies.newParticipantId),
          ),
        ),
      ),
    )
    socket.on('disconnect', () => {
      limits.eventLimiter.forget(socket.id)
      limits.draftLimiter.forget(socket.id)
      releaseSocket(socket).catch((error: unknown) => {
        logger.error({ err: error }, 'Failed to release socket')
      })
    })
  })
}
