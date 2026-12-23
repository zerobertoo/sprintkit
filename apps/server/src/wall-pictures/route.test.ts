import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WALL_PICTURE_SLOTS, WALL_PICTURES_ROUTE } from '@sprintkit/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type AppOptions, buildApp } from '../app.ts'

const CDN = 'https://openaccess-cdn.clevelandart.org'
const WEEK = 7 * 24 * 60 * 60 * 1000
const IMAGE = Buffer.from([0xff, 0xd8, 1, 2, 3])

// One artwork for each slot: landscape, portrait, square and panorama.
const sizes = [
  ['900', '600'],
  ['600', '900'],
  ['900', '900'],
  ['900', '300'],
]

const catalog = {
  data: sizes.map(([width, height], id) => ({
    id,
    title: `Painting ${id}`,
    creators: [{ description: 'Ana Painter' }],
    creation_date: '1890',
    url: `https://clevelandart.org/art/${id}`,
    technique: 'oil on canvas',
    images: { web: { url: `${CDN}/${id}.jpg`, width, height, filesize: '1000' } },
  })),
}

let currentTime: number
let museumDown: boolean
let apps: ReturnType<typeof buildApp>[]

const fakeFetch = vi.fn(async (input: string | URL | Request) => {
  if (museumDown) return new Response('down', { status: 503 })
  return String(input).startsWith(CDN) ? new Response(IMAGE) : Response.json(catalog)
})

beforeEach(() => {
  currentTime = Date.parse('2026-12-22T12:00:00Z')
  museumDown = false
  apps = []
  fakeFetch.mockClear()
})

afterEach(async () => {
  await Promise.all(apps.map(({ app }) => app.close()))
})

function createApp(options: AppOptions = {}) {
  const built = buildApp({
    maintenanceIntervalMs: 0,
    fetch: fakeFetch,
    now: () => currentTime,
    ...options,
  })
  apps.push(built)
  return built.app
}

const pictureUrl = (slot: string) => `${WALL_PICTURES_ROUTE}/${slot}`

describe('GET /api/wall-pictures/:slot', () => {
  it.each(WALL_PICTURE_SLOTS)('serves the %s picture of the week', async (slot) => {
    const response = await createApp().inject(pictureUrl(slot))

    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toBe('image/jpeg')
    expect(response.headers['cache-control']).toBe('public, no-cache')
    expect(response.headers['content-security-policy']).toContain("img-src 'self' data:")
    expect(response.rawPayload).toEqual(IMAGE)
  })

  it('answers 304 to a browser that already holds the picture', async () => {
    const app = createApp()
    const first = await app.inject(pictureUrl('square'))

    const second = await app.inject({
      url: pictureUrl('square'),
      headers: { 'if-none-match': String(first.headers.etag) },
    })

    expect(second.statusCode).toBe(304)
    expect(second.rawPayload).toHaveLength(0)
  })

  it('caches an older picture only briefly when the museum is down', async () => {
    const app = createApp()
    await app.inject(pictureUrl('landscape'))
    currentTime += WEEK
    museumDown = true

    const response = await app.inject(pictureUrl('landscape'))

    expect(response.statusCode).toBe(200)
    expect(response.headers['cache-control']).toBe('public, max-age=300')
    expect(response.rawPayload).toEqual(IMAGE)
  })

  it('answers 502 without caching when the museum is down and nothing was saved', async () => {
    museumDown = true

    const response = await createApp().inject(pictureUrl('portrait'))

    expect(response.statusCode).toBe(502)
    expect(response.headers['cache-control']).toBe('no-store')
  })

  it('answers 404 for an unknown slot without calling the museum', async () => {
    const response = await createApp().inject(pictureUrl('ceiling'))

    expect(response.statusCode).toBe(404)
    expect(fakeFetch).not.toHaveBeenCalled()
  })

  it('saves the picture in the configured directory', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'sprintkit-wall-route-'))
    try {
      await createApp({ wallPicturesDirectory: directory }).inject(pictureUrl('square'))

      expect(readdirSync(directory).sort()).toEqual([
        expect.stringMatching(/^\d+-square\.jpg$/),
        expect.stringMatching(/^\d+-square\.json$/),
      ])
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
})

describe('GET /api/wall-pictures', () => {
  it('lists the credit of every slot and when they change', async () => {
    const response = await createApp().inject(WALL_PICTURES_ROUTE)

    expect(response.statusCode).toBe(200)
    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.json().nextChangeAt).toBe(Date.parse('2026-12-28T00:00:00Z'))
    expect(response.json().refreshAvailableAt).toBe(0)
    expect(response.json().pictures).toEqual(
      WALL_PICTURE_SLOTS.map((slot, id) => ({
        slot,
        title: `Painting ${id}`,
        artist: 'Ana Painter',
        date: '1890',
        url: `https://clevelandart.org/art/${id}`,
      })),
    )
  })

  it('answers an empty list when there is no picture', async () => {
    museumDown = true

    const response = await createApp().inject(WALL_PICTURES_ROUTE)

    expect(response.statusCode).toBe(200)
    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.json().pictures).toEqual([])
  })
})
