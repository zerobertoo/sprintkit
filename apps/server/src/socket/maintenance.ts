import {
  expireTimerIfDue,
  isRoomExpired,
  promoteFacilitatorIfAbsent,
  pruneAbsentParticipants,
  releaseRevealIfDue,
} from '@sprintkit/room-rules'
import { broadcastRoomState } from './broadcast.ts'
import type { SocketDependencies } from './types.ts'

// Time-driven rules (facilitator handover, room expiration) run here because the pure rules only receive a clock.
export async function runMaintenance(dependencies: SocketDependencies): Promise<void> {
  const { io, store, mutex, timers, logger, now, limits } = dependencies
  const currentTime = now()
  limits.createRoomLimiter.sweep()
  limits.eventLimiter.sweep()
  limits.draftLimiter.sweep()
  limits.throwCooldownLimiter.sweep()
  limits.throwMinuteLimiter.sweep()
  limits.roomThrowLimiter.sweep()
  limits.seatThrowTargetLimiter.sweep()
  limits.reactionCooldownLimiter.sweep()
  limits.reactionMinuteLimiter.sweep()
  limits.roomReactionLimiter.sweep()
  limits.signalCooldownLimiter.sweep()

  for (const { id } of await store.list()) {
    await mutex.run(id, async () => {
      const room = await store.get(id)
      if (!room) return

      if (isRoomExpired(room, currentTime)) {
        timers.cancel(id)
        await store.delete(id)
        logger.info({ kind: room.kind }, 'Room expired')
        return
      }

      // A safety net for the per-room timeout, which is the normal way a timer ends.
      const updated = releaseRevealIfDue(
        expireTimerIfDue(
          pruneAbsentParticipants(promoteFacilitatorIfAbsent(room, currentTime), currentTime),
          currentTime,
        ),
        currentTime,
      )
      if (updated === room) return
      await store.save(updated)
      if (!updated.timer) timers.cancel(updated.id)
      await broadcastRoomState(io, updated, now)
    })
  }
}
