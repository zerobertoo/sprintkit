import { type CardNote, isHttpUrl, MAX_CARD_NOTE_LABEL_LENGTH } from '@sprintkit/shared'

export const CARD_NOTE_DRAFT_PROBLEM = {
  urlRequired: 'urlRequired',
  urlInvalid: 'urlInvalid',
  labelTooLong: 'labelTooLong',
} as const
export type CardNoteDraftProblem =
  (typeof CARD_NOTE_DRAFT_PROBLEM)[keyof typeof CARD_NOTE_DRAFT_PROBLEM]

export function cardNoteHostOf(note: CardNote): string | null {
  try {
    return new URL(note.url).hostname
  } catch {
    return null
  }
}

export function cardNoteLabelOf(note: CardNote): string {
  return note.label !== '' ? note.label : (cardNoteHostOf(note) ?? note.url)
}

export function cardNoteKeyOf(note: CardNote | null): string {
  return note ? JSON.stringify([note.label, note.url]) : ''
}

/** `undefined` is the first render, which never counts as a change. */
export function cardNoteChanged(
  previous: CardNote | null | undefined,
  current: CardNote | null,
): boolean {
  return previous !== undefined && cardNoteKeyOf(previous) !== cardNoteKeyOf(current)
}

export function validateCardNoteDraft(label: string, url: string): CardNoteDraftProblem | null {
  if (url.trim() === '') return CARD_NOTE_DRAFT_PROBLEM.urlRequired
  if (!isHttpUrl(url.trim())) return CARD_NOTE_DRAFT_PROBLEM.urlInvalid
  if (label.trim().length > MAX_CARD_NOTE_LABEL_LENGTH) return CARD_NOTE_DRAFT_PROBLEM.labelTooLong
  return null
}
