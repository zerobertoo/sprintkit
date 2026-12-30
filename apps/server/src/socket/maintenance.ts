import {
  expireTimerIfDue,
  isRoomExpired,
  promoteFacilitatorIfAbsent,
  pruneAbsentParticipants,
  releaseRevealIfDue,
} from '@sprintkit/room-rules'
import { broadcastRoomState } from './broadcast.ts'
import type { SocketDependencies } from './types.ts'

// The rules are pure and only receive a clock, so time-driven ones need this loop.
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

      // Expiry and reveal are only a safety net here: the per-room timeout normally handles them.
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
