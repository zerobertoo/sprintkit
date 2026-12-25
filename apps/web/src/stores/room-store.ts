import type {
  Ack,
  AddRetroActionItemPayload,
  CardNote,
  Deck,
  DrinkKind,
  ErrorCode,
  ReactionKind,
  RetroColumnTone,
  RetroStage,
  RetroStickerKind,
  RetroThrowPayload,
  RoomView,
  SendThrowPayload,
  Session,
  SetGroupsPayload,
  SetRetroSongPayload,
  SignalKind,
  UpdateRetroActionItemPayload,
} from '@sprintkit/shared'
import { CUSTOM_DECK, ERROR_CODE, ROOM_KIND } from '@sprintkit/shared'
import { create } from 'zustand'
import { loadDrink, saveDrink } from '../lib/drink.ts'
import { clearSession, loadSession, saveSession } from '../lib/session-storage.ts'
import { ensureConnected, socket } from '../lib/socket.ts'

export type RoomStatus =
  | 'idle'
  | 'connecting'
  | 'needs-name'
  | 'joined'
  | 'not-found'
  | 'full'
  | 'locked'
  | 'banned'
  | 'removed'
  | 'error'

const ENTERING_STATUSES: readonly RoomStatus[] = ['connecting', 'joined']

interface JoinRefusal {
  status: RoomStatus
  forgetsSession: boolean
  // The room no longer exists, so even a later action failing this way ends the visit.
  roomIsGone: boolean
}

const JOIN_REFUSALS: Partial<Record<ErrorCode, JoinRefusal>> = {
  [ERROR_CODE.roomNotFound]: { status: 'not-found', forgetsSession: true, roomIsGone: true },
  [ERROR_CODE.roomFull]: { status: 'full', forgetsSession: false, roomIsGone: false },
  [ERROR_CODE.roomLocked]: { status: 'locked', forgetsSession: false, roomIsGone: false },
  [ERROR_CODE.banned]: { status: 'banned', forgetsSession: true, roomIsGone: false },
}

function joinRefusalOf(error: ErrorCode): JoinRefusal | undefined {
  return Object.hasOwn(JOIN_REFUSALS, error) ? JOIN_REFUSALS[error] : undefined
}

export type CreateRoomResult =
  { ok: true; roomId: string } | { ok: false; error: ErrorCode | 'NETWORK' }

interface RoomStore {
  status: RoomStatus
  roomId: string | null
  view: RoomView | null
  online: boolean
  createRoom: (
    name: string,
    deck: Deck,
    customCards: string[] | undefined,
    accessCode?: string,
  ) => Promise<CreateRoomResult>
  createRetroRoom: (
    name: string,
    columns: { title: string; tone: RetroColumnTone }[],
    accessCode?: string,
  ) => Promise<CreateRoomResult>
  addRetroCard: (column: string, text: string, anonymous: boolean) => Promise<void>
  editRetroCard: (cardId: string, text: string) => Promise<void>
  deleteRetroCard: (cardId: string) => Promise<void>
  setRetroCardVisibility: (cardId: string, anonymous: boolean) => Promise<void>
  setRetroSticker: (cardId: string, kind: RetroStickerKind, on: boolean) => Promise<void>
  setRetroThrowsEnabled: (enabled: boolean) => Promise<void>
  throwRetroObject: (input: RetroThrowPayload) => Promise<ErrorCode | 'NETWORK' | null>
  sendReaction: (kind: ReactionKind) => Promise<ErrorCode | 'NETWORK' | null>
  setReactionsEnabled: (enabled: boolean) => Promise<void>
  sendPokerThrow: (input: SendThrowPayload) => Promise<ErrorCode | 'NETWORK' | null>
  setThrowsEnabled: (enabled: boolean) => Promise<void>
  setCardNote: (note: CardNote | null) => Promise<void>
  setSignal: (signal: SignalKind | null) => Promise<void>
  setGroups: (groups: SetGroupsPayload['groups']) => Promise<void>
  setParticipantGroup: (groupId: string | null, participantId?: string) => Promise<void>
  setGroupTurn: (groupId: string | null) => Promise<void>
  setTotalEnabled: (enabled: boolean) => Promise<void>
  setGroupFinal: (groupId: string, card: string) => Promise<boolean>
  startNextCard: () => Promise<void>
  updateRetroDraft: (column: string, text: string, anonymous: boolean) => Promise<void>
  clearRetroDraft: (column: string) => Promise<void>
  setRetroStage: (stage: RetroStage) => Promise<void>
  addRetroColumn: (title: string, tone?: RetroColumnTone) => Promise<void>
  setRetroColumnTone: (columnId: string, tone: RetroColumnTone) => Promise<void>
  renameRetroColumn: (columnId: string, title: string) => Promise<void>
  moveRetroColumn: (columnId: string, toIndex: number) => Promise<void>
  removeRetroColumn: (columnId: string) => Promise<void>
  voteRetroCard: (cardId: string, voted: boolean) => Promise<void>
  setRetroSong: (song: SetRetroSongPayload) => Promise<void>
  setRetroSongPlayback: (playing: boolean, positionMs: number) => Promise<void>
  addRetroActionItem: (item: AddRetroActionItemPayload) => Promise<void>
  updateRetroActionItem: (item: UpdateRetroActionItemPayload) => Promise<void>
  deleteRetroActionItem: (id: string) => Promise<void>
  enterRoom: (roomId: string) => Promise<void>
  joinWithName: (name: string) => Promise<void>
  vote: (card: string | null) => Promise<void>
  reveal: () => Promise<void>
  reset: () => Promise<void>
  startTimer: (seconds: number) => Promise<void>
  extendTimer: (seconds: number) => Promise<void>
  stopTimer: () => Promise<void>
  transferFacilitator: (participantId: string) => Promise<void>
  removeParticipant: (participantId: string) => Promise<void>
  setLocked: (locked: boolean) => Promise<void>
  regenerateAvatar: () => Promise<void>
  setDrink: (drink: DrinkKind) => Promise<void>
  leaveRoom: () => void
}

export const useRoomStore = create<RoomStore>((set, get) => {
  // Bumped on every enter and leave so a slow join from an earlier visit can never apply its result.
  let attempt = 0

  // A retro room refuses it, which changes nothing there, so the answer is not awaited.
  function serveRememberedDrink() {
    const drink = loadDrink()
    if (drink) socket.emit('participant:drink:set', { drink }, () => {})
  }

  async function joinRoom(roomId: string, name: string, token?: string): Promise<void> {
    const mine = attempt
    try {
      await ensureConnected()
      if (mine !== attempt) return
      const result = await socket.emitWithAck('room:join', { roomId, name, token })
      if (mine !== attempt) return

      if (result.ok) {
        saveSession(roomId, {
          participantId: result.data.participantId,
          token: result.data.token,
          name,
        })
        set({ status: 'joined' })
        serveRememberedDrink()
        return
      }
      const refusal = joinRefusalOf(result.error)
      if (refusal) {
        if (refusal.forgetsSession) clearSession(roomId)
        set({ status: refusal.status })
      } else if (token) {
        // The server also answers INVALID_PAYLOAD when a handler fails internally; with a stored name that is not the user's fault.
        set({ status: 'error' })
      } else {
        set({ status: 'needs-name' })
      }
    } catch {
      if (mine === attempt) set({ status: 'error' })
    }
  }

  async function act(send: () => Promise<Ack>): Promise<void> {
    await accepted(send)
  }

  // For an action whose refusal must stop the one that would follow it.
  async function accepted(send: () => Promise<Ack>): Promise<boolean> {
    try {
      const result = await send()
      if (result.ok) return true
      // The room is gone, or this participant is no longer allowed: the next room:state cannot fix it.
      const refusal = joinRefusalOf(result.error)
      if (refusal?.roomIsGone) set({ status: refusal.status })
    } catch {
      // A failed action is recovered by the next room:state after the connection returns.
    }
    return false
  }

  socket.on('room:state', (view) => set({ view }))
  // The server closes this connection right after; the status stops the reconnect from presenting the token again.
  socket.on('room:removed', () => {
    const { roomId } = get()
    if (roomId) clearSession(roomId)
    set({ status: 'removed', view: null })
  })
  socket.on('disconnect', () => set({ online: false }))
  socket.on('connect', () => {
    set({ online: true })
    const { roomId, status } = get()
    const stored = roomId ? loadSession(roomId) : null
    // A new socket has no session on the server, so a reconnect must present the token again.
    if (roomId && stored && status === 'joined') {
      void joinRoom(roomId, stored.name, stored.token)
    }
  })

  return {
    status: 'idle',
    roomId: null,
    view: null,
    online: socket.connected,

    async createRoom(name, deck, customCards, accessCode) {
      try {
        await ensureConnected()
        const result = await socket.emitWithAck('room:create', {
          name,
          deck,
          customCards: deck === CUSTOM_DECK ? customCards : undefined,
          accessCode: accessCode || undefined,
        })
        if (!result.ok) return { ok: false, error: result.error }
        const session: Session = result.data
        saveSession(session.roomId, {
          participantId: session.participantId,
          token: session.token,
          name,
        })
        set({ roomId: session.roomId, status: 'joined' })
        serveRememberedDrink()
        return { ok: true, roomId: session.roomId }
      } catch {
        return { ok: false, error: 'NETWORK' }
      }
    },

    async createRetroRoom(name, columns, accessCode) {
      try {
        await ensureConnected()
        const result = await socket.emitWithAck('room:create', {
          name,
          kind: ROOM_KIND.retro,
          columns,
          accessCode: accessCode || undefined,
        })
        if (!result.ok) return { ok: false, error: result.error }
        const session: Session = result.data
        saveSession(session.roomId, {
          participantId: session.participantId,
          token: session.token,
          name,
        })
        set({ roomId: session.roomId, status: 'joined' })
        return { ok: true, roomId: session.roomId }
      } catch {
        return { ok: false, error: 'NETWORK' }
      }
    },

    addRetroCard: (column, text, anonymous) =>
      act(() => socket.emitWithAck('retro:card:add', { column, text, anonymous })),
    editRetroCard: (cardId, text) =>
      act(() => socket.emitWithAck('retro:card:edit', { cardId, text })),
    deleteRetroCard: (cardId) => act(() => socket.emitWithAck('retro:card:delete', { cardId })),
    updateRetroDraft: (column, text, anonymous) =>
      act(() => socket.emitWithAck('retro:draft:update', { column, text, anonymous })),
    clearRetroDraft: (column) => act(() => socket.emitWithAck('retro:draft:clear', { column })),
    setRetroCardVisibility: (cardId, anonymous) =>
      act(() => socket.emitWithAck('retro:card:visibility', { cardId, anonymous })),
    setRetroSticker: (cardId, kind, on) =>
      act(() => socket.emitWithAck('retro:sticker:set', { cardId, kind, on })),
    setRetroThrowsEnabled: (enabled) =>
      act(() => socket.emitWithAck('retro:throws:set', { enabled })),
    async throwRetroObject(input) {
      try {
        const result = await socket.emitWithAck('retro:throw', input)
        return result.ok ? null : result.error
      } catch {
        return 'NETWORK'
      }
    },
    async sendReaction(kind) {
      try {
        const result = await socket.emitWithAck('reaction:send', { kind })
        return result.ok ? null : result.error
      } catch {
        return 'NETWORK'
      }
    },
    setReactionsEnabled: (enabled) => act(() => socket.emitWithAck('reactions:set', { enabled })),
    async sendPokerThrow(input) {
      try {
        const result = await socket.emitWithAck('throw:send', input)
        return result.ok ? null : result.error
      } catch {
        return 'NETWORK'
      }
    },
    setThrowsEnabled: (enabled) => act(() => socket.emitWithAck('throws:set', { enabled })),
    setCardNote: (note) => act(() => socket.emitWithAck('card-note:set', { note })),
    setSignal: (signal) => act(() => socket.emitWithAck('signal:set', { signal })),
    setGroups: (groups) => act(() => socket.emitWithAck('groups:set', { groups })),
    setParticipantGroup: (groupId, participantId) =>
      act(() => socket.emitWithAck('participant:group:set', { groupId, participantId })),
    setGroupTurn: (groupId) => act(() => socket.emitWithAck('group:turn:set', { groupId })),
    setTotalEnabled: (enabled) => act(() => socket.emitWithAck('total:set', { enabled })),
    setGroupFinal: (groupId, card) =>
      accepted(() => socket.emitWithAck('group:final:set', { groupId, card })),
    startNextCard: () => act(() => socket.emitWithAck('card:next')),
    setRetroStage: (stage) => act(() => socket.emitWithAck('retro:stage:set', { stage })),
    addRetroColumn: (title, tone) =>
      act(() => socket.emitWithAck('retro:column:add', { title, tone })),
    setRetroColumnTone: (columnId, tone) =>
      act(() => socket.emitWithAck('retro:column:tone', { columnId, tone })),
    renameRetroColumn: (columnId, title) =>
      act(() => socket.emitWithAck('retro:column:rename', { columnId, title })),
    moveRetroColumn: (columnId, toIndex) =>
      act(() => socket.emitWithAck('retro:column:move', { columnId, toIndex })),
    removeRetroColumn: (columnId) =>
      act(() => socket.emitWithAck('retro:column:remove', { columnId })),
    voteRetroCard: (cardId, voted) =>
      act(() => socket.emitWithAck('retro:vote', { cardId, voted })),
    setRetroSong: (song) => act(() => socket.emitWithAck('retro:song:set', song)),
    addRetroActionItem: (item) => act(() => socket.emitWithAck('retro:action:add', item)),
    updateRetroActionItem: (item) => act(() => socket.emitWithAck('retro:action:update', item)),
    deleteRetroActionItem: (id) => act(() => socket.emitWithAck('retro:action:delete', { id })),
    setRetroSongPlayback: (playing, positionMs) =>
      act(() => socket.emitWithAck('retro:song:playback', { playing, positionMs })),

    async enterRoom(roomId) {
      const current = get()
      // A failed attempt must be retryable, so only an attempt in flight or a finished join is skipped.
      const alreadyEntering = ENTERING_STATUSES.includes(current.status)
      if (current.roomId === roomId && alreadyEntering) return
      if (current.roomId) get().leaveRoom()

      attempt += 1
      set({ roomId, status: 'connecting', view: null })
      const stored = loadSession(roomId)
      if (!stored) {
        set({ status: 'needs-name' })
        return
      }
      await joinRoom(roomId, stored.name, stored.token)
    },

    async joinWithName(name) {
      const { roomId } = get()
      if (!roomId) return
      attempt += 1
      set({ status: 'connecting' })
      await joinRoom(roomId, name)
    },

    vote: (card) => act(() => socket.emitWithAck('vote:cast', { card })),
    reveal: () => act(() => socket.emitWithAck('round:reveal')),
    reset: () => act(() => socket.emitWithAck('round:reset')),
    startTimer: (seconds) => act(() => socket.emitWithAck('timer:start', { seconds })),
    extendTimer: (seconds) => act(() => socket.emitWithAck('timer:extend', { seconds })),
    stopTimer: () => act(() => socket.emitWithAck('timer:stop')),
    transferFacilitator: (participantId) =>
      act(() => socket.emitWithAck('facilitator:transfer', { participantId })),
    removeParticipant: (participantId) =>
      act(() => socket.emitWithAck('participant:remove', { participantId })),
    setLocked: (locked) => act(() => socket.emitWithAck('room:lock', { locked })),
    regenerateAvatar: () => act(() => socket.emitWithAck('participant:avatar:regenerate')),
    setDrink: (drink) => {
      saveDrink(drink)
      return act(() => socket.emitWithAck('participant:drink:set', { drink }))
    },

    // Leaving drops the socket: the server ties a socket to one participant for its whole life.
    leaveRoom() {
      attempt += 1
      socket.disconnect()
      set({ roomId: null, status: 'idle', view: null, online: false })
    },
  }
})
