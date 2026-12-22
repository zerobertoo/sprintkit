export const REACTION_KINDS = ['agree', 'love', 'funny', 'celebrate', 'look'] as const
export type ReactionKind = (typeof REACTION_KINDS)[number]

export const SIGNAL_KINDS = ['hand', 'context', 'time'] as const
export type SignalKind = (typeof SIGNAL_KINDS)[number]

export const DRINK_KINDS = ['coffee', 'tea', 'water', 'juice', 'energy', 'mate', 'none'] as const
export type DrinkKind = (typeof DRINK_KINDS)[number]
export const NO_DRINK = 'none' satisfies DrinkKind

export const REACTION_COOLDOWN_MS = 800
export const SIGNAL_COOLDOWN_MS = 500
export const MAX_REACTIONS_PER_PERSON_PER_MINUTE = 20
export const MAX_REACTIONS_PER_ROOM_PER_MINUTE = 80

// The participant id is already public in the room view, and a reaction is named by nature: it rises from a seat.
export interface ReactionSentEvent {
  id: string
  participantId: string
  kind: ReactionKind
}
