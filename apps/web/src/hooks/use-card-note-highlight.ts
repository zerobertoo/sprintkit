import type { CardNote } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'
import { cardNoteChanged } from '../lib/card-note.ts'

const HIGHLIGHT_MS = 1200

/**
 * Tells when the note really changed. `highlighted` is off in calm and for the first note the screen sees;
 * `changeCount` still moves in calm, so the text announcement is not lost.
 */
export function useCardNoteHighlight(
  note: CardNote | null,
  calm: boolean,
): { highlighted: boolean; changeCount: number } {
  const previous = useRef<CardNote | null | undefined>(undefined)
  const [highlighted, setHighlighted] = useState(false)
  const [changeCount, setChangeCount] = useState(0)

  useEffect(() => {
    const before = previous.current
    previous.current = note
    if (!cardNoteChanged(before, note)) return
    setChangeCount((count) => count + 1)
    if (calm) return
    setHighlighted(true)
    const timer = setTimeout(() => setHighlighted(false), HIGHLIGHT_MS)
    return () => {
      clearTimeout(timer)
      setHighlighted(false)
    }
  }, [note, calm])

  return { highlighted, changeCount }
}
