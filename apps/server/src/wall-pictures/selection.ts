import type { WallPictureSlot } from '@sprintkit/shared'
import { type Credit, creditOfEntry } from './credit.ts'

export const IMAGE_HOST_PREFIX = 'https://openaccess-cdn.clevelandart.org/'
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

// The catalog lists handscrolls as paintings; framed, anything wider than this is just a blur.
const MAX_ASPECT_RATIO = 3.5
// Tall scrolls lose most of the painting to the portrait frame's crop.
const MIN_ASPECT_RATIO = 0.6
const OIL_TECHNIQUE = /^oil\b/i
const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS
// The Unix epoch fell on a Thursday: the shift makes weeks turn over on Monday.
const MONDAY_OFFSET_MS = 3 * DAY_MS

export interface Artwork {
  id: number
  url: string
  width: number
  height: number
  credit?: Credit
}

/** Which set is up, and since when the weeks are counted. */
export interface Rotation {
  edition: number
  startedAt: number
  refreshedAt: number | null
}

// Until someone refreshes, weeks are the calendar ones and the edition counts them.
export const CALENDAR_ROTATION: Rotation = {
  edition: 0,
  startedAt: -MONDAY_OFFSET_MS,
  refreshedAt: null,
}

export function editionAt({ edition, startedAt }: Rotation, now: number): number {
  return edition + Math.floor((now - startedAt) / WEEK_MS)
}

export function nextChangeAfter({ startedAt }: Rotation, now: number): number {
  return startedAt + (Math.floor((now - startedAt) / WEEK_MS) + 1) * WEEK_MS
}

export function weekIndexOf(now: number): number {
  return editionAt(CALENDAR_ROTATION, now)
}

export function slotOfRatio(ratio: number): WallPictureSlot {
  if (ratio < 0.9) return 'portrait'
  if (ratio <= 1.1) return 'square'
  if (ratio <= 2) return 'landscape'
  return 'panorama'
}

interface CatalogEntry {
  id?: unknown
  technique?: unknown
  images?: { web?: { url?: unknown; width?: unknown; height?: unknown; filesize?: unknown } } | null
}

function toArtwork(entry: CatalogEntry | null): Artwork | undefined {
  const web = entry?.images?.web
  const id = entry?.id
  const url = web?.url
  const width = Number(web?.width)
  const height = Number(web?.height)
  if (typeof id !== 'number' || typeof url !== 'string') return undefined
  // Screens and scrolls are cataloged as paintings too, and framed they look like repeated strips.
  if (!OIL_TECHNIQUE.test(String(entry?.technique))) return undefined
  if (!url.startsWith(IMAGE_HOST_PREFIX) || !(width > 0) || !(height > 0)) return undefined
  if (Number(web?.filesize) > MAX_IMAGE_BYTES) return undefined
  const ratio = width / height
  if (ratio < MIN_ASPECT_RATIO || ratio > MAX_ASPECT_RATIO) return undefined
  return { id, url, width, height, credit: creditOfEntry(entry) }
}

export function parseArtworks(body: unknown): Artwork[] {
  const data = (body as { data?: unknown } | null | undefined)?.data
  if (!Array.isArray(data)) return []
  return data.flatMap((entry: CatalogEntry | null) => toArtwork(entry) ?? [])
}

export function pickArtwork(
  artworks: Artwork[],
  slot: WallPictureSlot,
  week: number,
): Artwork | undefined {
  const fitting = artworks
    .filter((artwork) => slotOfRatio(artwork.width / artwork.height) === slot)
    .sort((a, b) => a.id - b.id)
  return fitting[week % fitting.length]
}
