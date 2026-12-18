import { useEffect } from 'react'

const SHORTCUT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

export const SHORTCUT_COUNT = SHORTCUT_KEYS.length

/**
 * Keys 1 to 9 and 0 pick the card at that position in the deck; the chosen card's key again takes the vote back.
 * Position, not face value, keeps it working for custom decks.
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
  useEffect(() => {
    if (!enabled) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
      if (isTypingTarget(event.target)) return
      const vote = voteForShortcut(event.key, cards, selected)
      if (vote === undefined) return
      event.preventDefault()
      onVote(vote)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [cards, selected, enabled, onVote])
}
