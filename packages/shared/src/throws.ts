import {
  MAX_RETRO_THROWS_PER_PERSON_PER_MINUTE,
  MAX_RETRO_THROWS_PER_ROOM_PER_MINUTE,
  RETRO_THROW_COOLDOWN_MS,
  RETRO_THROW_KINDS,
  type RetroThrowKind,
} from './retro-extras.ts'

export const THROW_KINDS = RETRO_THROW_KINDS
export type ThrowKind = RetroThrowKind

// A tomato on a person weighs more than one on the table, so seats only get the friendly items.
export const SEAT_THROW_KINDS = [
  'confetti',
  'paper-plane',
  'paper-ball',
] as const satisfies readonly ThrowKind[]

export function isSeatThrowKind(kind: ThrowKind): boolean {
  return (SEAT_THROW_KINDS as readonly ThrowKind[]).includes(kind)
}

export const THROW_AIM = { table: 'table', seat: 'seat' } as const

export type ThrowAim =
  { type: typeof THROW_AIM.table } | { type: typeof THROW_AIM.seat; participantId: string }

export const THROW_COOLDOWN_MS = RETRO_THROW_COOLDOWN_MS
export const MAX_THROWS_PER_PERSON_PER_MINUTE = MAX_RETRO_THROWS_PER_PERSON_PER_MINUTE
export const MAX_THROWS_PER_ROOM_PER_MINUTE = MAX_RETRO_THROWS_PER_ROOM_PER_MINUTE
// Keeps one person from being pelted by the whole room.
export const MAX_SEAT_THROWS_PER_TARGET_PER_MINUTE = 6

// Carries no participant id, socket id or origin of the sender: an anonymous throw is not traceable.
// The receiving client decides where the item comes from.
export interface ThrowThrownEvent {
  id: string
  kind: ThrowKind
  aim: ThrowAim
  authorName: string | null
}
