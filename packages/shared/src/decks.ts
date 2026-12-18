import { MAX_CARD_LENGTH, MAX_CUSTOM_CARDS } from './limits.ts'
import type { RevealedRoomView } from './views.ts'

export const COFFEE_CARD = '☕'
export const UNSURE_CARD = '?'
const HALF_CARD = '½'

export const DECK_CARDS = {
  fibonacci: ['0', '1', '2', '3', '5', '8', '13', '21', UNSURE_CARD, COFFEE_CARD],
  tshirt: ['XS', 'S', 'M', 'L', 'XL', UNSURE_CARD, COFFEE_CARD],
  'modified-fibonacci': [
    '0',
    HALF_CARD,
    '1',
    '2',
    '3',
    '5',
    '8',
    '13',
    '20',
    '40',
    '100',
    UNSURE_CARD,
    COFFEE_CARD,
  ],
  'powers-of-two': ['1', '2', '4', '8', '16', '32', '64', UNSURE_CARD, COFFEE_CARD],
} as const

export type PresetDeck = keyof typeof DECK_CARDS

export const CUSTOM_DECK = 'custom'

export type Deck = PresetDeck | typeof CUSTOM_DECK

export const PRESET_DECKS = Object.keys(DECK_CARDS) as [PresetDeck, ...PresetDeck[]]

export const DECKS = [...PRESET_DECKS, CUSTOM_DECK] as [Deck, ...Deck[]]

export const DEFAULT_DECK: Deck = 'fibonacci'

export function isCardOfDeck(cards: readonly string[], card: string): boolean {
  return cards.includes(card)
}

// Null for cards with no size: the T-shirt sizes, "?" and the coffee break.
export function cardNumericValue(card: string): number | null {
  if (card === HALF_CARD) return 0.5
  return /^\d+$/.test(card) ? Number(card) : null
}

// Only decks with numeric cards get an average and a median.
export function deckIsNumeric(cards: readonly string[]): boolean {
  return cards.some((card) => cardNumericValue(card) !== null)
}

export const ROUND_EASTER_EGG = { unanimous: 'unanimous', nobodyKnows: 'nobody-knows' } as const
export type RoundEasterEgg = (typeof ROUND_EASTER_EGG)[keyof typeof ROUND_EASTER_EGG]

const MIN_VOTES_FOR_EASTER_EGG = 2

// In a numeric deck any card without a size is a "null" vote; in a text deck (T-shirt sizes,
// custom words) only "?" is, otherwise every vote would count. The coffee break is a request
// for a pause, not an admission of not knowing, so it is never a "null" vote.
function isNullVote(cards: readonly string[], card: string): boolean {
  if (card === COFFEE_CARD) return false
  if (card === UNSURE_CARD) return true
  return deckIsNumeric(cards) && cardNumericValue(card) === null
}

/**
 * Detects the round's easter eggs: everybody on the same card, or everybody on a "null" card
 * (nobody knows). Needs at least two votes and a vote from every connected participant, so an
 * early reveal never counts as "everybody"; "nobody knows" wins when the shared card is itself null.
 */
export function detectRoundEasterEgg(
  cards: readonly string[],
  votes: Record<string, string>,
  connectedParticipants: number,
): RoundEasterEgg | null {
  const cast = Object.values(votes)
  if (cast.length < Math.max(MIN_VOTES_FOR_EASTER_EGG, connectedParticipants)) return null
  if (cast.every((card) => isNullVote(cards, card))) return ROUND_EASTER_EGG.nobodyKnows
  if (cast.every((card) => card === cast[0])) return ROUND_EASTER_EGG.unanimous
  return null
}

export function easterEggOfRevealedRound(
  view: Pick<RevealedRoomView, 'cards' | 'votes' | 'participants'>,
): RoundEasterEgg | null {
  const connectedParticipants = view.participants.filter(({ connected }) => connected).length
  return detectRoundEasterEgg(view.cards, view.votes, connectedParticipants)
}

/**
 * Turns what the facilitator typed into a card list: commas, semicolons, spaces and
 * line breaks separate cards, and repeated cards are dropped. Validation of the limits stays
 * with `customCardsSchema`, so the same rule runs on the client and on the server.
 */
export function parseCustomCards(text: string): string[] {
  const cards = text
    .split(/[\s,;]+/)
    .map((card) => card.trim())
    .filter((card) => card.length > 0)
  return [...new Set(cards)]
}

export const CUSTOM_CARD_RULES = { maxCards: MAX_CUSTOM_CARDS, maxLength: MAX_CARD_LENGTH } as const
