import {
  type CanvasPoint,
  RETRO_CURSOR_IDLE_MS,
  RETRO_DRAG_LEASE_MS,
  type RetroLiveDrag,
  type RetroLiveFrame,
  type RetroLiveItem,
  retroLiveItemKey,
} from '@sprintkit/shared'

interface StoredCursor extends CanvasPoint {
  seenAt: number
}

interface StoredDrag extends RetroLiveDrag {
  seenAt: number
}

interface RoomLive {
  cursors: Map<string, StoredCursor>
  drags: Map<string, StoredDrag>
}

/**
 * Cursors and live drags are ephemeral: kept in memory only, never part of the room state, never
 * logged and never replayed, so someone who joins later sees nothing of what happened before.
 */
export class LiveHub {
  private readonly rooms = new Map<string, RoomLive>()
  private readonly dirtyRooms = new Set<string>()

  setCursor(roomId: string, participantId: string, point: CanvasPoint, now: number): void {
    this.room(roomId).cursors.set(participantId, { ...point, seenAt: now })
    this.dirtyRooms.add(roomId)
  }

  clearCursor(roomId: string, participantId: string): void {
    if (this.rooms.get(roomId)?.cursors.delete(participantId)) this.dirtyRooms.add(roomId)
  }

  /** Cursors stop being valid the moment the room stops showing them; nothing frozen may linger on screens. */
  clearCursors(roomId: string): void {
    const live = this.rooms.get(roomId)
    if (!live || live.cursors.size === 0) return
    live.cursors.clear()
    this.dirtyRooms.add(roomId)
  }

  /** A stage that freezes the board must not leave a half-finished drag standing on other screens. */
  clearDrags(roomId: string): void {
    const live = this.rooms.get(roomId)
    if (!live || live.drags.size === 0) return
    live.drags.clear()
    this.dirtyRooms.add(roomId)
  }

  setDrag(roomId: string, item: RetroLiveItem, point: CanvasPoint, now: number): void {
    this.room(roomId).drags.set(retroLiveItemKey(item), { item, ...point, seenAt: now })
    this.dirtyRooms.add(roomId)
  }

  endDrag(roomId: string, item: RetroLiveItem): void {
    if (this.rooms.get(roomId)?.drags.delete(retroLiveItemKey(item))) this.dirtyRooms.add(roomId)
  }

  dropRoom(roomId: string): void {
    this.rooms.delete(roomId)
    this.dirtyRooms.delete(roomId)
  }

  /** Rooms with something new to say since the last call. */
  takeDirtyRooms(): string[] {
    const dirty = [...this.dirtyRooms]
    this.dirtyRooms.clear()
    return dirty
  }

  /**
   * What one participant gets: everyone's cursor but their own, and the drags in flight. A drag
   * carries no actor, and nothing expired is ever included.
   */
  frameFor(
    roomId: string,
    viewerId: string,
    options: { showCursors: boolean; knownParticipants: (id: string) => boolean },
  ): RetroLiveFrame {
    const live = this.rooms.get(roomId)
    if (!live) return { cursors: [], drags: [] }
    const cursors = options.showCursors
      ? [...live.cursors]
          .filter(([id]) => id !== viewerId && options.knownParticipants(id))
          .map(([participantId, { x, y }]) => ({ participantId, x, y }))
      : []
    const drags = [...live.drags.values()].map(({ item, x, y }) => ({ item, x, y }))
    return { cursors, drags }
  }

  // A pointer that stopped reporting (closed laptop, lost frame) must not leave a ghost behind.
  sweep(now: number): void {
    for (const [roomId, live] of this.rooms) {
      let changed = false
      for (const [id, cursor] of live.cursors) {
        if (now - cursor.seenAt > RETRO_CURSOR_IDLE_MS) {
          live.cursors.delete(id)
          changed = true
        }
      }
      for (const [key, drag] of live.drags) {
        if (now - drag.seenAt > RETRO_DRAG_LEASE_MS) {
          live.drags.delete(key)
          changed = true
        }
      }
      if (changed) this.dirtyRooms.add(roomId)
      if (live.cursors.size === 0 && live.drags.size === 0) this.rooms.delete(roomId)
    }
  }

  private room(roomId: string): RoomLive {
    let live = this.rooms.get(roomId)
    if (!live) {
      live = { cursors: new Map(), drags: new Map() }
      this.rooms.set(roomId, live)
    }
    return live
  }
}
