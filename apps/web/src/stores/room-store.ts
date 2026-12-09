import type {
  Ack,
  AddRetroActionItemPayload,
  Deck,
  ErrorCode,
  GroupRetroCardPayload,
  RetroArrangeMode,
  RetroColumnTone,
  RetroStage,
  RetroStickerKind,
  RetroThrowPayload,
  RoomView,
  Session,
  SetRetroSongPayload,
  UpdateRetroActionItemPayload,
} from '@sprintkit/shared'
import { create } from 'zustand'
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

export type CreateRoomResult =
  | { ok: true; roomId: string }
  | { ok: false; error: ErrorCode | 'NETWORK' }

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
  moveRetroCard: (cardId: string, x: number, y: number) => Promise<void>
  resizeRetroCard: (cardId: string, width: number, height: number) => Promise<void>
  groupRetroCard: (cardId: string, target: GroupRetroCardPayload['target']) => Promise<void>
  addRetroActionItem: (item: AddRetroActionItemPayload) => Promise<void>
  updateRetroActionItem: (item: UpdateRetroActionItemPayload) => Promise<void>
  deleteRetroActionItem: (id: string) => Promise<void>
  renameRetroGroup: (groupId: string, title: string) => Promise<void>
  moveRetroGroup: (groupId: string, x: number, y: number) => Promise<void>
  dissolveRetroGroup: (groupId: string) => Promise<void>
  setRetroArrangeMode: (mode: RetroArrangeMode) => Promise<void>
  setRetroCursorsEnabled: (enabled: boolean) => Promise<void>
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
  leaveRoom: () => void
}

export const useRoomStore = create<RoomStore>((set, get) => {
  // Bumped on every enter and leave so a slow join from an earlier visit can never apply its result.
  let attempt = 0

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
        return
      }
      if (result.error === 'ROOM_NOT_FOUND') {
        clearSession(roomId)
        set({ status: 'not-found' })
      } else if (result.error === 'ROOM_FULL') {
        set({ status: 'full' })
      } else if (result.error === 'ROOM_LOCKED') {
        set({ status: 'locked' })
      } else if (result.error === 'BANNED') {
        clearSession(roomId)
        set({ status: 'banned' })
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
    try {
      const result = await send()
      if (result.ok) return
      // The room is gone, or this participant is no longer allowed: the next room:state cannot fix it.
      if (result.error === 'ROOM_NOT_FOUND') set({ status: 'not-found' })
    } catch {
      // A failed action is recovered by the next room:state after the connection returns.
    }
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
          customCards: deck === 'custom' ? customCards : undefined,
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

    async createRetroRoom(name, columns, accessCode) {
      try {
        await ensureConnected()
        const result = await socket.emitWithAck('room:create', {
          name,
          kind: 'retro',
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
    moveRetroCard: (cardId, x, y) =>
      act(() => socket.emitWithAck('retro:card:move', { cardId, x, y })),
    resizeRetroCard: (cardId, width, height) =>
      act(() => socket.emitWithAck('retro:card:resize', { cardId, width, height })),
    groupRetroCard: (cardId, target) =>
      act(() => socket.emitWithAck('retro:card:group', { cardId, target })),
    addRetroActionItem: (item) => act(() => socket.emitWithAck('retro:action:add', item)),
    updateRetroActionItem: (item) => act(() => socket.emitWithAck('retro:action:update', item)),
    deleteRetroActionItem: (id) => act(() => socket.emitWithAck('retro:action:delete', { id })),
    renameRetroGroup: (groupId, title) =>
      act(() => socket.emitWithAck('retro:group:rename', { groupId, title })),
    moveRetroGroup: (groupId, x, y) =>
      act(() => socket.emitWithAck('retro:group:move', { groupId, x, y })),
    dissolveRetroGroup: (groupId) =>
      act(() => socket.emitWithAck('retro:group:dissolve', { groupId })),
    setRetroArrangeMode: (mode) => act(() => socket.emitWithAck('retro:arrange:set', { mode })),
    setRetroCursorsEnabled: (enabled) =>
      act(() => socket.emitWithAck('retro:cursors:set', { enabled })),
    setRetroSongPlayback: (playing, positionMs) =>
      act(() => socket.emitWithAck('retro:song:playback', { playing, positionMs })),

    async enterRoom(roomId) {
      const current = get()
      // A failed attempt must be retryable, so only an attempt in flight or a finished join is skipped.
      const alreadyEntering = current.status === 'connecting' || current.status === 'joined'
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

    // Leaving drops the socket: the server ties a socket to one participant for its whole life.
    leaveRoom() {
      attempt += 1
      socket.disconnect()
      set({ roomId: null, status: 'idle', view: null, online: false })
    },
  }
})
