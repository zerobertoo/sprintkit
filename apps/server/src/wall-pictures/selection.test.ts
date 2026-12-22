import { describe, expect, it } from 'vitest'
import { type Artwork, parseArtworks, pickArtwork, slotOfRatio, weekIndexOf } from './selection.ts'

const CDN = 'https://openaccess-cdn.clevelandart.org'

function catalogEntry(id: number, web: Record<string, string>) {
  return { id, technique: 'oil on canvas', images: { web } }
}

describe('weekIndexOf', () => {
  it('turns over at Monday midnight UTC', () => {
    expect(weekIndexOf(Date.parse('2026-12-20T23:59:59Z')) + 1).toBe(
      weekIndexOf(Date.parse('2026-12-21T00:00:00Z')),
    )
    expect(weekIndexOf(Date.parse('2026-12-21T00:00:00Z'))).toBe(
      weekIndexOf(Date.parse('2026-12-27T23:59:59Z')),
    )
  })
})

describe('slotOfRatio', () => {
  it('classifies width over height into the wall slots', () => {
    expect([0.5, 0.9, 1.1, 1.5, 2, 2.4].map(slotOfRatio)).toEqual([
      'portrait',
      'square',
      'square',
      'landscape',
      'landscape',
      'panorama',
    ])
  })
})

describe('parseArtworks', () => {
  const valid = { url: `${CDN}/a/a_web.jpg`, width: '900', height: '600', filesize: '1000' }

  it('reads the textual measures of the web image', () => {
    expect(parseArtworks({ data: [catalogEntry(1, valid)] })).toEqual([
      { id: 1, url: valid.url, width: 900, height: 600 },
    ])
  })

  it('drops foreign hosts, missing measures, oversized files and broken entries', () => {
    const data = [
      catalogEntry(1, { ...valid, url: 'https://example.com/a.jpg' }),
      catalogEntry(2, { ...valid, url: 'https://openaccess-cdn.clevelandart.org.evil.com/a.jpg' }),
      catalogEntry(3, { url: valid.url, height: '600' }),
      catalogEntry(4, { ...valid, height: '0' }),
      catalogEntry(5, { ...valid, filesize: String(5 * 1024 * 1024 + 1) }),
      { id: 6, images: null },
      null,
    ]
    expect(parseArtworks({ data })).toEqual([])
  })

  it('drops handscrolls too wide to be read in a frame', () => {
    const data = [
      catalogEntry(1, { ...valid, width: '900', height: '288' }),
      catalogEntry(2, { ...valid, width: '900', height: '30' }),
    ]
    expect(parseArtworks({ data }).map((artwork) => artwork.id)).toEqual([1])
  })

  it('drops scrolls too tall to survive the portrait crop', () => {
    const data = [
      catalogEntry(1, { ...valid, width: '540', height: '900' }),
      catalogEntry(2, { ...valid, width: '539', height: '900' }),
    ]
    expect(parseArtworks({ data }).map((artwork) => artwork.id)).toEqual([1])
  })

  it('keeps only oil paintings, leaving out folding screens and scrolls', () => {
    const data = [
      { ...catalogEntry(1, valid), technique: 'Oil on wood panel' },
      { ...catalogEntry(2, valid), technique: 'eight-panel folding screen; ink on silk' },
      { ...catalogEntry(3, valid), technique: undefined },
    ]
    expect(parseArtworks({ data }).map((artwork) => artwork.id)).toEqual([1])
  })

  it('returns nothing for a body that is not a catalog', () => {
    for (const body of [null, undefined, 'html', 42, {}, { data: 'x' }]) {
      expect(parseArtworks(body)).toEqual([])
    }
  })
})

describe('pickArtwork', () => {
  const artwork = (id: number, width: number): Artwork => ({
    id,
    url: `${CDN}/${id}.jpg`,
    width,
    height: 100,
  })
  const artworks = [artwork(30, 150), artwork(10, 150), artwork(5, 50), artwork(20, 150)]

  it('rotates by id through the artworks of the slot, one per week', () => {
    expect([0, 1, 2, 3].map((week) => pickArtwork(artworks, 'landscape', week)?.id)).toEqual([
      10, 20, 30, 10,
    ])
    expect(pickArtwork(artworks, 'landscape', 7)).toEqual(pickArtwork(artworks, 'landscape', 7))
  })

  it('returns undefined when no artwork fits the slot', () => {
    expect(pickArtwork(artworks, 'panorama', 1)).toBeUndefined()
  })
})
