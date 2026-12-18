import { describe, expect, it } from 'vitest'
import {
  CARD_NOTE_DRAFT_PROBLEM,
  cardNoteChanged,
  cardNoteHostOf,
  cardNoteKeyOf,
  cardNoteLabelOf,
  validateCardNoteDraft,
} from './card-note.ts'

const NOTE = { label: 'PROJ-12', url: 'https://example.com/PROJ-12' }

describe('cardNoteLabelOf', () => {
  it('prefers the label, then the host name, then the raw link', () => {
    expect(cardNoteLabelOf(NOTE)).toBe('PROJ-12')
    expect(cardNoteLabelOf({ label: '', url: 'https://example.com/a/b' })).toBe('example.com')
    expect(cardNoteLabelOf({ label: '', url: 'not a link' })).toBe('not a link')
  })
})

describe('cardNoteKeyOf', () => {
  it('is the same for the same content in a new object, and differs otherwise', () => {
    expect(cardNoteKeyOf({ ...NOTE })).toBe(cardNoteKeyOf(NOTE))
    expect(cardNoteKeyOf({ ...NOTE, label: 'x' })).not.toBe(cardNoteKeyOf(NOTE))
    expect(cardNoteKeyOf(null)).toBe('')
  })
})

describe('cardNoteHostOf', () => {
  it('names where the link goes, or nothing when it cannot be read', () => {
    expect(cardNoteHostOf(NOTE)).toBe('example.com')
    expect(cardNoteHostOf({ label: '', url: 'not a link' })).toBeNull()
  })
})

describe('cardNoteChanged', () => {
  it('is silent on the first render and for a repeat', () => {
    expect(cardNoteChanged(undefined, NOTE)).toBe(false)
    expect(cardNoteChanged(NOTE, { ...NOTE })).toBe(false)
    expect(cardNoteChanged(null, null)).toBe(false)
  })

  it('sees a new, edited or cleared note', () => {
    expect(cardNoteChanged(null, NOTE)).toBe(true)
    expect(cardNoteChanged(NOTE, { ...NOTE, label: 'PROJ-13' })).toBe(true)
    expect(cardNoteChanged(NOTE, null)).toBe(true)
  })
})

describe('validateCardNoteDraft', () => {
  it('accepts a link with or without a label', () => {
    expect(validateCardNoteDraft('', 'https://example.com')).toBeNull()
    expect(validateCardNoteDraft('PROJ-12', ' https://example.com ')).toBeNull()
  })

  it('names the first problem', () => {
    expect(validateCardNoteDraft('x', '   ')).toBe(CARD_NOTE_DRAFT_PROBLEM.urlRequired)
    expect(validateCardNoteDraft('x', 'javascript:alert(1)')).toBe(
      CARD_NOTE_DRAFT_PROBLEM.urlInvalid,
    )
    expect(validateCardNoteDraft('a'.repeat(61), 'https://example.com')).toBe(
      CARD_NOTE_DRAFT_PROBLEM.labelTooLong,
    )
  })
})
