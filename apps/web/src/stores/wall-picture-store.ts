import { type Ack, ERROR_CODE } from '@sprintkit/shared'
import { create } from 'zustand'
import { socket } from '../lib/socket.ts'

// the server downloads the whole set before answering
const REFRESH_TIMEOUT_MS = 60_000

interface WallPictureStore {
  /** The set the server is showing; null until it says. */
  edition: number | null
  refreshing: boolean
  refresh: () => Promise<Ack>
}

export const useWallPictureStore = create<WallPictureStore>((set) => ({
  edition: null,
  refreshing: false,
  refresh: async () => {
    set({ refreshing: true })
    try {
      return await socket.timeout(REFRESH_TIMEOUT_MS).emitWithAck('wall-pictures:refresh')
    } catch {
      return { ok: false, error: ERROR_CODE.unavailable }
    } finally {
      set({ refreshing: false })
    }
  },
}))

socket.on('wall-pictures:changed', ({ edition }) => useWallPictureStore.setState({ edition }))
