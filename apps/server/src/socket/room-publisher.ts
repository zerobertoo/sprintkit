import { expireTimerIfDue, isPokerRoom, type Room, releaseRevealIfDue } from '@sprintkit/room-rules'
import { broadcastRoomState } from './broadcast.ts'
import type { SocketDependencies } from './types.ts'

// Every state change goes through here, so the room's pending wake-up always matches what clients were told.
export function createRoomPublisher(dependencies: SocketDependencies) {
  const { io, store, mutex, timers, logger, now } = dependencies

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
      if (updated !== room) await store.save(updated)
      // Still running when the wake-up fired early: publishing schedules the next one.
      await publish(updated)
    })
  }

  return publish
}
