import { describe, expect, it } from 'vitest'
import { creditOfEntry, parseStoredCredit } from './credit.ts'

const PAGE = 'https://clevelandart.org/art/1958.31'
const entry = {
  title: 'Adeline Ravoux',
  creators: [{ description: 'Vincent van Gogh (Dutch, 1853–1890)' }],
  creation_date: '1890',
  url: PAGE,
}
const credit = {
  title: 'Adeline Ravoux',
  artist: 'Vincent van Gogh (Dutch, 1853–1890)',
  date: '1890',
  url: PAGE,
}

describe('creditOfEntry', () => {
  it('reads the title, the first creator, the date and the page', () => {
    expect(creditOfEntry(entry)).toEqual(credit)
  })

  it('leaves out what the museum does not say', () => {
    expect(creditOfEntry({ title: 'Untitled', creators: [] })).toEqual({
      title: 'Untitled',
      artist: null,
      date: null,
      url: null,
    })
  })

  it('gives no credit without a title', () => {
    for (const title of [undefined, null, 42, '   ']) {
      expect(creditOfEntry({ ...entry, title })).toBeUndefined()
    }
    expect(creditOfEntry(null)).toBeUndefined()
  })

  it('caps long texts and flattens control characters', () => {
    const result = creditOfEntry({ ...entry, title: `A\n\tB${'x'.repeat(500)}` })
    expect(result?.title).toHaveLength(200)
    expect(result?.title.startsWith('A B')).toBe(true)
  })

  it.each([
    'http://clevelandart.org/art/1',
    'https://clevelandart.org.evil.com/art/1',
    'https://evil.com/https://clevelandart.org/',
    'https://clevelandart.org@evil.com/art/1',
    'https://user@clevelandart.org/art/1',
    'https://clevelandart.org:8443/art/1',
    'javascript:alert(1)',
    'not a url',
    `https://clevelandart.org/${'a'.repeat(600)}`,
  ])('refuses the page url %s', (url) => {
    expect(creditOfEntry({ ...entry, url })?.url).toBeNull()
  })
})

describe('parseStoredCredit', () => {
  it('reads back a saved credit, checking it again', () => {
    expect(parseStoredCredit(JSON.stringify(credit))).toEqual(credit)
    expect(
      parseStoredCredit(JSON.stringify({ ...credit, url: 'https://evil.com' }))?.url,
    ).toBeNull()
  })

  it('gives no credit for a broken file', () => {
    for (const text of ['', '{', 'null', '[]', '{"artist":"x"}']) {
      expect(parseStoredCredit(text)).toBeUndefined()
    }
  })
})
