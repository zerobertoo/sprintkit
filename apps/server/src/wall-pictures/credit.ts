import type { WallPictureCredit } from '@sprintkit/shared'

export type Credit = Omit<WallPictureCredit, 'slot'>

const PAGE_ORIGIN = 'https://clevelandart.org'
const MAX_LENGTH = { title: 200, artist: 150, date: 60, url: 300 } as const

function textOf(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null
  return (
    value
      .replace(/[\p{Cc}\s]+/gu, ' ')
      .trim()
      .slice(0, maxLength) || null
  )
}

function pageOf(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > MAX_LENGTH.url) return null
  const page = URL.parse(value)
  if (page?.origin !== PAGE_ORIGIN || page.username || page.password) return null
  return page.href
}

function creditOf(title: unknown, artist: unknown, date: unknown, url: unknown) {
  const cleanTitle = textOf(title, MAX_LENGTH.title)
  if (!cleanTitle) return undefined
  return {
    title: cleanTitle,
    artist: textOf(artist, MAX_LENGTH.artist),
    date: textOf(date, MAX_LENGTH.date),
    url: pageOf(url),
  }
}

export function creditOfEntry(entry: unknown): Credit | undefined {
  const { title, creators, creation_date, url } = Object(entry)
  const creator = Array.isArray(creators) ? creators[0] : undefined
  return creditOf(title, creator?.description, creation_date, url)
}

export function parseStoredCredit(text: string): Credit | undefined {
  let stored: unknown
  try {
    stored = JSON.parse(text)
  } catch {
    return undefined
  }
  const { title, artist, date, url } = Object(stored)
  return creditOf(title, artist, date, url)
}
