import { COFFEE_CARD, UNSURE_CARD } from '@sprintkit/shared'
import { useEffect, useRef } from 'react'

const SHORTCUT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

export const SHORTCUT_COUNT = SHORTCUT_KEYS.length

// Time to type the second digit of a card such as 13 or 21.
export const DIGIT_SEQUENCE_WINDOW_MS = 600

const WHOLE_NUMBER = /^\d+$/

/**
 * Decks of whole numbers (plus "?" and the coffee break) are played by value: the key "8" votes 8 and
 * "1" then "3" votes 13. Any other deck (T-shirt sizes, halves, custom words) is played by position.
 */
export function isPlayedByValue(cards: readonly string[]): boolean {
  const numbers = cards.filter((card) => WHOLE_NUMBER.test(card))
  const others = cards.filter((card) => !WHOLE_NUMBER.test(card))
  return numbers.length > 0 && others.every((card) => card === UNSURE_CARD || card === COFFEE_CARD)
}

/** The key printed under a card, or null when the key is just the card's own face. */
export function shortcutLabelOf(cards: readonly string[], index: number): string | null {
  if (isPlayedByValue(cards)) return null
  return SHORTCUT_KEYS[index] ?? null
}

/**
 * Keys 1 to 9 and 0 pick the card at that position in the deck; the chosen card's key again takes the vote back.
 * @returns the vote to send (a card, or null to remove it), or undefined when the key means nothing here.
 */
export function voteForShortcut(
  key: string,
  cards: readonly string[],
  selected: string | null,
): string | null | undefined {
  const position = SHORTCUT_KEYS.indexOf(key)
  const card = position >= 0 ? cards[position] : undefined
  if (card === undefined) return undefined
  return card === selected ? null : card
}

export interface ValueShortcutResult {
  vote: string | null | undefined
  // Digits typed so far, kept only while a longer card could still be completed.
  buffer: string
}

function toggled(card: string, selected: string | null): string | null {
  return card === selected ? null : card
}

/**
 * Value-based shortcuts: digits spell the card (1, 3 -> 13), "?" is the unsure card and "c" the coffee break.
 * A card that is also the start of another one (1 and 13) is voted at once and replaced if the next digit arrives.
 */
export function voteForValueShortcut(
  key: string,
  buffer: string,
  cards: readonly string[],
  selected: string | null,
): ValueShortcutResult {
  const lowerKey = key.toLowerCase()
  if (key === UNSURE_CARD && cards.includes(UNSURE_CARD)) {
    return { vote: toggled(UNSURE_CARD, selected), buffer: '' }
  }
  if (lowerKey === 'c' && cards.includes(COFFEE_CARD)) {
    return { vote: toggled(COFFEE_CARD, selected), buffer: '' }
  }
  if (!/^\d$/.test(key)) return { vote: undefined, buffer: '' }

  const numbers = cards.filter((card) => WHOLE_NUMBER.test(card))
  const completesCard = buffer !== '' && numbers.includes(buffer + key)
  const typed = completesCard ? buffer + key : key
  const hasLongerCard = numbers.some((card) => card !== typed && card.startsWith(typed))
  const nextBuffer = hasLongerCard ? typed : ''

  if (!numbers.includes(typed)) return { vote: undefined, buffer: nextBuffer }
  if (typed === selected) return { vote: completesCard ? undefined : null, buffer: nextBuffer }
  return { vote: typed, buffer: nextBuffer }
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

export function useVoteShortcuts(
  cards: readonly string[],
  selected: string | null,
  enabled: boolean,
  onVote: (card: string | null) => void,
): void {
  const sequence = useRef({ buffer: '', at: 0 })

  useEffect(() => {
    if (!enabled) return
    const byValue = isPlayedByValue(cards)

    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
      if (isTypingTarget(event.target)) return
      let vote: string | null | undefined
      if (byValue) {
        const now = Date.now()
        const buffer =
          now - sequence.current.at <= DIGIT_SEQUENCE_WINDOW_MS ? sequence.current.buffer : ''
        const result = voteForValueShortcut(event.key, buffer, cards, selected)
        sequence.current = { buffer: result.buffer, at: now }
        vote = result.vote
      } else {
        vote = voteForShortcut(event.key, cards, selected)
      }
      if (vote === undefined) return
      event.preventDefault()
      onVote(vote)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [cards, selected, enabled, onVote])
}
