import {
  CUSTOM_CARD_RULES,
  DECKS,
  DEFAULT_DECK,
  type Deck,
  parseCustomCards,
} from '@sprintkit/shared'

const STORAGE_KEY = 'sprintkit:preferences'

export interface RoomPreferences {
  deck: Deck
  name: string
  customCards: string[]
}

const DEFAULT_PREFERENCES: RoomPreferences = { deck: DEFAULT_DECK, name: '', customCards: [] }

// Older versions stored the text the facilitator had typed, so a string is still read.
function customCardsOf(stored: unknown): string[] {
  const text = Array.isArray(stored)
    ? stored.filter((card) => typeof card === 'string').join(' ')
    : typeof stored === 'string'
      ? stored
      : ''
  return parseCustomCards(text)
    .filter((card) => card.length <= CUSTOM_CARD_RULES.maxLength)
    .slice(0, CUSTOM_CARD_RULES.maxCards)
}

// Storage can be missing or throw (private windows, blocked site data): the form just starts empty.
export function loadRoomPreferences(): RoomPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_PREFERENCES
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_PREFERENCES

    const deck = 'deck' in parsed ? DECKS.find((candidate) => candidate === parsed.deck) : undefined
    const name = 'name' in parsed && typeof parsed.name === 'string' ? parsed.name : ''
    const customCards = 'customCards' in parsed ? customCardsOf(parsed.customCards) : []
    return { deck: deck ?? DEFAULT_DECK, name, customCards }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

export function saveRoomPreferences(preferences: RoomPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
  } catch {
    // The next visit simply starts from the defaults.
  }
}
