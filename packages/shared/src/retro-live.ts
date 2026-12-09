import { RETRO_STAGE_RULES } from './retro-stages.ts'
import type { RetroStage } from './views.ts'

export type RetroLiveItem = { card: string } | { group: string }

/** A cursor carries only who and where. Never a card id, a hover target or a selection. */
export interface RetroLiveCursor {
  participantId: string
  x: number
  y: number
}

/** A drag has no actor: everyone sees that an item is moving, not who moves it. */
export interface RetroLiveDrag {
  item: RetroLiveItem
  x: number
  y: number
}

export interface RetroLiveFrame {
  cursors: RetroLiveCursor[]
  drags: RetroLiveDrag[]
}

/**
 * Cursors only exist while discussing: no drafts or new cards then, so a cursor can never line up
 * with an authoring event. They start switched off, because with everyone arranging a cursor moving
 * together with a card would point at whoever drags it; the facilitator can turn them on.
 */
export function areCursorsActive(room: { cursorsEnabled: boolean; stage: RetroStage }): boolean {
  return room.cursorsEnabled && RETRO_STAGE_RULES[room.stage].showsCursors
}

export function retroLiveItemKey(item: RetroLiveItem): string {
  return 'card' in item ? `card:${item.card}` : `group:${item.group}`
}
