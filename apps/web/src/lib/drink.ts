import { DRINK_KINDS, type DrinkKind, NO_DRINK } from '@sprintkit/shared'

const STORAGE_KEY = 'sprintkit:drink'

// Nobody is given an empty spot: going without is only ever a choice.
const SERVED = DRINK_KINDS.filter((drink) => drink !== NO_DRINK)

/** The drink on the table for someone: their pick, or one drawn from their avatar seed. */
export function drinkOf(participant: { avatarSeed: string; drink?: DrinkKind }): DrinkKind {
  if (participant.drink) return participant.drink
  let hash = 7
  for (const character of participant.avatarSeed) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  }
  return SERVED[hash % SERVED.length] ?? 'coffee'
}

// Storage can be missing or throw (private windows, blocked site data): the draw then stands.
export function loadDrink(): DrinkKind | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return DRINK_KINDS.find((kind) => kind === stored) ?? null
  } catch {
    return null
  }
}

export function saveDrink(drink: DrinkKind): void {
  try {
    localStorage.setItem(STORAGE_KEY, drink)
  } catch {
    // The choice still holds for this room.
  }
}
