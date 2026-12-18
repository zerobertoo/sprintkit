import { PHASE, type Phase } from '@sprintkit/shared'
import { useEffect } from 'react'
import { isTypingTarget } from './use-vote-shortcuts.ts'

export type FacilitatorShortcut = 'reveal' | 'reset'

/**
 * R reveals the cards while voting (once somebody voted) and N starts the next round after the reveal.
 * @returns the action for the key, or undefined when the key means nothing in this phase.
 */
export function facilitatorShortcutFor(
  key: string,
  phase: Phase,
  canReveal: boolean,
): FacilitatorShortcut | undefined {
  const lowerKey = key.toLowerCase()
  if (lowerKey === 'r' && phase === PHASE.voting && canReveal) return 'reveal'
  if (lowerKey === 'n' && phase === PHASE.revealed) return 'reset'
  return undefined
}

export function useFacilitatorShortcuts(
  enabled: boolean,
  phase: Phase,
  canReveal: boolean,
  onReveal: () => void,
  onReset: () => void,
): void {
  useEffect(() => {
    if (!enabled) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
      if (event.defaultPrevented || isTypingTarget(event.target)) return
      // A seat menu waiting for a confirmation owns the keyboard until it closes.
      if (event.target instanceof Element && event.target.closest('[data-seat-menu]')) return
      const shortcut = facilitatorShortcutFor(event.key, phase, canReveal)
      if (!shortcut) return
      event.preventDefault()
      if (shortcut === 'reveal') onReveal()
      else onReset()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [enabled, phase, canReveal, onReveal, onReset])
}
