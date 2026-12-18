import type { CardNote } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'
import { cardNoteChanged, cardNoteKeyOf } from '../lib/card-note.ts'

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
  // The effect keys on the content: every room update brings a new note object, which must not end the flash early.
  const noteRef = useRef(note)
  noteRef.current = note
  const key = cardNoteKeyOf(note)
  const [highlighted, setHighlighted] = useState(false)
  const [changeCount, setChangeCount] = useState(0)

  useEffect(() => {
    const before = previous.current
    previous.current = noteRef.current
    if (!cardNoteChanged(before, noteRef.current)) return
    setChangeCount((count) => count + 1)
    if (calm) return
    setHighlighted(true)
    const timer = setTimeout(() => setHighlighted(false), HIGHLIGHT_MS)
    return () => {
      clearTimeout(timer)
      setHighlighted(false)
    }
  }, [key, calm])

  return { highlighted, changeCount }
}
