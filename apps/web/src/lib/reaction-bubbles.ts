import type { ReactionKind, ReactionSentEvent } from '@sprintkit/shared'

// A burst of reactions must not pile up on screen without limit.
export const MAX_LIVE_BUBBLES = 12
const MAX_OFFSET_PX = 12

export interface Bubble {
  id: string
  participantId: string
  kind: ReactionKind
  // Spreads bubbles that rise from the same seat at the same time.
  offsetX: number
}

export function addBubble(
  live: Bubble[],
  event: ReactionSentEvent,
  random: () => number,
  limit = MAX_LIVE_BUBBLES,
): Bubble[] {
  if (live.some(({ id }) => id === event.id)) return live
  const offsetX = Math.round((random() * 2 - 1) * MAX_OFFSET_PX)
  const next = [
    ...live,
    { id: event.id, participantId: event.participantId, kind: event.kind, offsetX },
  ]
  return next.slice(-limit)
}

export function removeBubble(live: Bubble[], id: string): Bubble[] {
  return live.some((bubble) => bubble.id === id) ? live.filter((bubble) => bubble.id !== id) : live
}
