import { describe, expect, it } from 'vitest'
import {
  isPlayedByValue,
  shortcutLabelOf,
  voteForShortcut,
  voteForValueShortcut,
} from './use-vote-shortcuts.ts'

const CARDS = ['3', '6', '9', '?']
const FIBONACCI = ['0', '1', '2', '3', '5', '8', '13', '21', '?', '☕']

describe('voteForShortcut', () => {
  it('picks the card at the pressed position, not the one with that face value', () => {
    expect(voteForShortcut('1', CARDS, null)).toBe('3')
    expect(voteForShortcut('2', CARDS, null)).toBe('6')
    expect(voteForShortcut('4', CARDS, '3')).toBe('?')
  })

  it('takes the vote back when the chosen card is pressed again', () => {
    expect(voteForShortcut('2', CARDS, '6')).toBeNull()
  })

  it('means nothing for keys past the deck or outside the number row', () => {
    expect(voteForShortcut('5', CARDS, null)).toBeUndefined()
    expect(voteForShortcut('a', CARDS, null)).toBeUndefined()
    expect(voteForShortcut('Enter', CARDS, null)).toBeUndefined()
  })

  it('reaches the tenth card with zero', () => {
    const cards = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
    expect(voteForShortcut('0', cards, null)).toBe('10')
  })
})

describe('isPlayedByValue', () => {
  it('plays whole-number decks by value, with the unsure and coffee cards', () => {
    expect(isPlayedByValue(FIBONACCI)).toBe(true)
    expect(isPlayedByValue(['1', '2', '4', '8', '16', '?', '☕'])).toBe(true)
  })

  it('plays T-shirt, halves and custom words by position', () => {
    expect(isPlayedByValue(['XS', 'S', 'M', '?'])).toBe(false)
    expect(isPlayedByValue(['0', '½', '1', '2'])).toBe(false)
    expect(isPlayedByValue(['?', '☕'])).toBe(false)
  })
})

describe('shortcutLabelOf', () => {
  it('prints a key only when it differs from the card', () => {
    expect(shortcutLabelOf(FIBONACCI, 5)).toBeNull()
    expect(shortcutLabelOf(['XS', 'S', 'M'], 1)).toBe('2')
    expect(shortcutLabelOf(['XS', 'S', 'M'], 12)).toBeNull()
  })
})

describe('voteForValueShortcut', () => {
  it('votes the card with that face value', () => {
    expect(voteForValueShortcut('8', '', FIBONACCI, null).vote).toBe('8')
    expect(voteForValueShortcut('3', '', FIBONACCI, null).vote).toBe('3')
    expect(voteForValueShortcut('0', '', FIBONACCI, null).vote).toBe('0')
  })

  it('spells cards with two digits: 1 then 3 is 13, 2 then 1 is 21', () => {
    const first = voteForValueShortcut('1', '', FIBONACCI, null)
    expect(first).toEqual({ vote: '1', buffer: '1' })
    expect(voteForValueShortcut('3', first.buffer, FIBONACCI, '1')).toEqual({
      vote: '13',
      buffer: '',
    })
    const two = voteForValueShortcut('2', '', FIBONACCI, null)
    expect(voteForValueShortcut('1', two.buffer, FIBONACCI, '2').vote).toBe('21')
  })

  it('takes the vote back when the chosen card is pressed again', () => {
    expect(voteForValueShortcut('5', '', FIBONACCI, '5').vote).toBeNull()
    expect(voteForValueShortcut('1', '', FIBONACCI, '1')).toEqual({ vote: null, buffer: '1' })
  })

  it('restarts the sequence when the second digit does not complete a card', () => {
    expect(voteForValueShortcut('5', '1', FIBONACCI, '1')).toEqual({ vote: '5', buffer: '' })
  })

  it('waits for the next digit when the card only exists as a longer number', () => {
    const cards = ['1', '2', '4', '8', '16', '32', '64', '?']
    expect(voteForValueShortcut('6', '', cards, null)).toEqual({ vote: undefined, buffer: '6' })
    expect(voteForValueShortcut('4', '6', cards, null).vote).toBe('64')
  })

  it('maps ? to the unsure card and c to the coffee break', () => {
    expect(voteForValueShortcut('?', '', FIBONACCI, null).vote).toBe('?')
    expect(voteForValueShortcut('c', '', FIBONACCI, null).vote).toBe('☕')
    expect(voteForValueShortcut('C', '', FIBONACCI, '☕').vote).toBeNull()
  })

  it('means nothing for a digit with no card and for other keys', () => {
    expect(voteForValueShortcut('9', '', FIBONACCI, null).vote).toBeUndefined()
    expect(voteForValueShortcut('x', '', FIBONACCI, null).vote).toBeUndefined()
    expect(voteForValueShortcut('c', '', ['1', '2', '?'], null).vote).toBeUndefined()
  })
})
