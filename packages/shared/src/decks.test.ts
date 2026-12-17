import { describe, expect, it } from 'vitest'
import {
  cardNumericValue,
  DECK_CARDS,
  deckIsNumeric,
  detectRoundEasterEgg,
  isCardOfDeck,
  PRESET_DECKS,
  parseCustomCards,
} from './decks.ts'
import { createRoomPayloadSchema, customCardsSchema } from './schemas.ts'

describe('decks', () => {
  it('defines the Fibonacci and T-shirt decks from the PRD', () => {
    expect(DECK_CARDS.fibonacci).toEqual(['0', '1', '2', '3', '5', '8', '13', '21', '?', '☕'])
    expect(DECK_CARDS.tshirt).toEqual(['XS', 'S', 'M', 'L', 'XL', '?', '☕'])
  })

  it('offers the modified Fibonacci and powers of two presets', () => {
    expect(DECK_CARDS['modified-fibonacci']).toEqual([
      '0',
      '½',
      '1',
      '2',
      '3',
      '5',
      '8',
      '13',
      '20',
      '40',
      '100',
      '?',
      '☕',
    ])
    expect(DECK_CARDS['powers-of-two']).toEqual(['1', '2', '4', '8', '16', '32', '64', '?', '☕'])
  })

  it('ends every deck with "?" and the coffee break', () => {
    for (const deck of PRESET_DECKS) {
      expect(DECK_CARDS[deck].slice(-2)).toEqual(['?', '☕'])
    }
  })

  it('accepts only cards that belong to the deck', () => {
    expect(isCardOfDeck(DECK_CARDS.fibonacci, '13')).toBe(true)
    expect(isCardOfDeck(DECK_CARDS.fibonacci, 'XL')).toBe(false)
    expect(isCardOfDeck(DECK_CARDS.tshirt, 'XL')).toBe(true)
    expect(isCardOfDeck(DECK_CARDS.tshirt, '5')).toBe(false)
    expect(isCardOfDeck(DECK_CARDS['modified-fibonacci'], '½')).toBe(true)
    expect(isCardOfDeck(DECK_CARDS.fibonacci, '½')).toBe(false)
  })
})

describe('parseCustomCards', () => {
  it('splits on commas, semicolons, spaces and line breaks, dropping repeats', () => {
    expect(parseCustomCards('3, 6;9\n12  6 ?')).toEqual(['3', '6', '9', '12', '?'])
  })

  it('returns nothing for blank text', () => {
    expect(parseCustomCards('  ,; ')).toEqual([])
  })
})

describe('customCardsSchema', () => {
  it('accepts the team sequence', () => {
    const sequence = ['3', '6', '9', '12', '18', '24', '30', '36', '48', '?']
    expect(customCardsSchema.safeParse(sequence).success).toBe(true)
  })

  it('rejects too few, too many, repeated, too long or spaced cards', () => {
    expect(customCardsSchema.safeParse(['1']).success).toBe(false)
    expect(customCardsSchema.safeParse(Array.from({ length: 21 }, (_, i) => `${i}`)).success).toBe(
      false,
    )
    expect(customCardsSchema.safeParse(['1', '1']).success).toBe(false)
    expect(customCardsSchema.safeParse(['1', '123456789']).success).toBe(false)
    expect(customCardsSchema.safeParse(['1', 'a b']).success).toBe(false)
  })
})

describe('createRoomPayloadSchema', () => {
  it('requires the cards for the custom deck and not for presets', () => {
    expect(createRoomPayloadSchema.safeParse({ name: 'Ana', deck: 'custom' }).success).toBe(false)
    expect(
      createRoomPayloadSchema.safeParse({ name: 'Ana', deck: 'custom', customCards: ['1', '2'] })
        .success,
    ).toBe(true)
    expect(createRoomPayloadSchema.safeParse({ name: 'Ana', deck: 'tshirt' }).success).toBe(true)
  })
})

describe('cardNumericValue', () => {
  it('reads digit cards and the half card', () => {
    expect(cardNumericValue('8')).toBe(8)
    expect(cardNumericValue('0')).toBe(0)
    expect(cardNumericValue('½')).toBe(0.5)
  })

  it('has no value for sizes, unsure and the coffee break', () => {
    expect(cardNumericValue('?')).toBeNull()
    expect(cardNumericValue('☕')).toBeNull()
    expect(cardNumericValue('XS')).toBeNull()
  })
})

describe('deckIsNumeric', () => {
  it('is true for every deck except T-shirt', () => {
    expect(deckIsNumeric(DECK_CARDS.fibonacci)).toBe(true)
    expect(deckIsNumeric(DECK_CARDS['modified-fibonacci'])).toBe(true)
    expect(deckIsNumeric(DECK_CARDS['powers-of-two'])).toBe(true)
    expect(deckIsNumeric(DECK_CARDS.tshirt)).toBe(false)
  })
})

describe('detectRoundEasterEgg', () => {
  const fibonacci = DECK_CARDS.fibonacci
  const tshirt = DECK_CARDS.tshirt

  it('flags unanimity when everyone picks the same card', () => {
    expect(detectRoundEasterEgg(fibonacci, { a: '5', b: '5', c: '5' }, 3)).toBe('unanimous')
    expect(detectRoundEasterEgg(tshirt, { a: 'M', b: 'M' }, 2)).toBe('unanimous')
  })

  it('ignores rounds where a connected participant has not voted', () => {
    expect(detectRoundEasterEgg(fibonacci, { a: '5', b: '5' }, 10)).toBeNull()
    expect(detectRoundEasterEgg(fibonacci, { a: '?', b: '?' }, 3)).toBeNull()
  })

  it('still counts the votes of people who left after voting', () => {
    expect(detectRoundEasterEgg(fibonacci, { a: '5', b: '5', c: '5' }, 2)).toBe('unanimous')
  })

  it('flags "nobody knows" when everyone picks a card without a size', () => {
    expect(detectRoundEasterEgg(fibonacci, { a: '?', b: '?' }, 2)).toBe('nobody-knows')
    expect(detectRoundEasterEgg(['1', '2', 'nope', 'idk'], { a: 'nope', b: 'idk' }, 2)).toBe(
      'nobody-knows',
    )
    expect(detectRoundEasterEgg(tshirt, { a: '?', b: '?' }, 2)).toBe('nobody-knows')
  })

  it('does not take the coffee break as "not knowing"', () => {
    expect(detectRoundEasterEgg(fibonacci, { a: '?', b: '☕' }, 2)).toBeNull()
    expect(detectRoundEasterEgg(tshirt, { a: '?', b: '☕' }, 2)).toBeNull()
    expect(detectRoundEasterEgg(fibonacci, { a: '☕', b: '☕' }, 2)).toBe('unanimous')
  })

  it('does nothing with fewer than two votes or mixed votes', () => {
    expect(detectRoundEasterEgg(fibonacci, { a: '5' }, 1)).toBeNull()
    expect(detectRoundEasterEgg(fibonacci, {}, 0)).toBeNull()
    expect(detectRoundEasterEgg(fibonacci, { a: '5', b: '8' }, 2)).toBeNull()
    expect(detectRoundEasterEgg(fibonacci, { a: '5', b: '?' }, 2)).toBeNull()
  })
})
