import { describe, expect, it } from 'vitest'
import { isHttpUrl } from './card-note.ts'
import { MAX_CARD_NOTE_LABEL_LENGTH, MAX_CARD_NOTE_URL_LENGTH } from './limits.ts'
import { setCardNotePayloadSchema } from './schemas.ts'

describe('isHttpUrl', () => {
  it('accepts web links, whatever the case of the scheme', () => {
    for (const link of [
      'https://example.com/a?b=1#c',
      'http://example.com',
      'HTTPS://Example.com',
    ]) {
      expect(isHttpUrl(link)).toBe(true)
    }
  })

  it('rejects other schemes, relative links, credentials and nonsense', () => {
    for (const link of [
      'javascript:alert(1)',
      'data:text/html,x',
      'file:///etc/passwd',
      'ftp://example.com',
      '//example.com',
      'example.com',
      'https://a:b@example.com',
      'https://',
      '',
    ]) {
      expect(isHttpUrl(link)).toBe(false)
    }
  })
})

describe('setCardNotePayloadSchema', () => {
  it('accepts clearing the note', () => {
    expect(setCardNotePayloadSchema.safeParse({ note: null }).success).toBe(true)
  })

  it('trims the label and the link and allows an empty label', () => {
    const parsed = setCardNotePayloadSchema.parse({
      note: { label: '  PROJ-12  ', url: '  https://example.com/x  ' },
    })
    expect(parsed.note).toEqual({ label: 'PROJ-12', url: 'https://example.com/x' })
    expect(
      setCardNotePayloadSchema.safeParse({ note: { label: '', url: 'https://example.com' } })
        .success,
    ).toBe(true)
  })

  it('rejects a missing, unsafe or over-long link and an over-long label', () => {
    const tooLongUrl = `https://example.com/${'a'.repeat(MAX_CARD_NOTE_URL_LENGTH)}`
    const tooLongLabel = 'a'.repeat(MAX_CARD_NOTE_LABEL_LENGTH + 1)
    for (const note of [
      { label: 'x' },
      { label: 'x', url: 'javascript:alert(1)' },
      { label: 'x', url: tooLongUrl },
      { label: tooLongLabel, url: 'https://example.com' },
    ]) {
      expect(setCardNotePayloadSchema.safeParse({ note }).success).toBe(false)
    }
  })
})
