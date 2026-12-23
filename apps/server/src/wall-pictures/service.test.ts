import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { weekIndexOf } from './selection.ts'
import { createWallPictures } from './service.ts'

const CDN = 'https://openaccess-cdn.clevelandart.org'
const DAY = 24 * 60 * 60 * 1000
const START = Date.parse('2026-12-22T12:00:00Z')

let directory: string
let currentTime: number
let museumDown: boolean

const imageBytes = (url: string) =>
  Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.from(url.slice(CDN.length))])

const catalog = {
  data: [1, 2, 3].map((id) => ({
    id,
    title: `Painting ${id}`,
    technique: 'oil on canvas',
    images: {
      web: { url: `${CDN}/${id}.jpg`, width: '900', height: '600', filesize: '1000' },
    },
  })),
}

const fakeFetch = vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
  if (museumDown) return new Response('<!doctype html><title>Maintenance</title>')
  const url = String(input)
  if (url.startsWith(CDN)) return new Response(imageBytes(url))
  return Response.json(catalog)
})

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'sprintkit-wall-'))
  currentTime = START
  museumDown = false
  fakeFetch.mockClear()
})

afterEach(() => {
  rmSync(directory, { recursive: true, force: true })
})

function createService(overrides: { directory?: string; onError?: (error: unknown) => void } = {}) {
  return createWallPictures({ directory, fetch: fakeFetch, now: () => currentTime, ...overrides })
}

function expectedImage(week: number) {
  return imageBytes(`${CDN}/${(week % 3) + 1}.jpg`)
}

const fileName = (week: number) => `${week}-landscape.jpg`
const creditName = (week: number) => `${week}-landscape.json`
const filesOf = (week: number) => [fileName(week), creditName(week)]

const expectedCredit = (week: number) => ({
  title: `Painting ${(week % 3) + 1}`,
  artist: null,
  date: null,
  url: null,
})

describe('createWallPictures', () => {
  it('fetches once for concurrent requests', async () => {
    const service = createService()
    const results = await Promise.all([service.get('landscape'), service.get('landscape')])
    await service.get('landscape')
    const week = weekIndexOf(currentTime)
    for (const result of results) {
      expect(result).toEqual({
        body: expectedImage(week),
        credit: expectedCredit(week),
        stale: false,
      })
    }
    expect(fakeFetch).toHaveBeenCalledTimes(2)
    expect(readdirSync(directory).sort()).toEqual(filesOf(week))
  })

  it('asks for the catalog once for all the slots of a week', async () => {
    const service = createService()
    await Promise.all([service.get('landscape'), service.get('portrait'), service.get('square')])
    await service.get('panorama')
    const catalogRequests = fakeFetch.mock.calls.filter(([input]) => !String(input).startsWith(CDN))
    expect(catalogRequests).toHaveLength(1)
    expect(String(catalogRequests[0]?.[0])).toContain('medium=oil')
  })

  it('refuses redirects and bounds every request with a timeout', async () => {
    await createService().get('landscape')
    for (const [, init] of fakeFetch.mock.calls) {
      expect(init?.redirect).toBe('error')
      expect(init?.signal).toBeInstanceOf(AbortSignal)
    }
  })

  it('serves the saved file after a restart without calling the museum', async () => {
    await createService().get('landscape')
    fakeFetch.mockClear()
    const result = await createService().get('landscape')
    const week = weekIndexOf(currentTime)
    expect(result).toEqual({
      body: expectedImage(week),
      credit: expectedCredit(week),
      stale: false,
    })
    expect(fakeFetch).not.toHaveBeenCalled()
  })

  it('moves to another artwork on the next week and removes files older than the previous one', async () => {
    const service = createService()
    const firstWeek = weekIndexOf(currentTime)
    const first = await service.get('landscape')
    writeFileSync(join(directory, 'notes.txt'), 'keep')
    writeFileSync(join(directory, '1-unknown.jpg'), 'keep')
    currentTime += 7 * DAY
    const second = await service.get('landscape')
    expect(second?.body).not.toEqual(first?.body)
    expect(readdirSync(directory)).toEqual(expect.arrayContaining(filesOf(firstWeek)))
    currentTime += 7 * DAY
    await service.get('landscape')
    expect(readdirSync(directory).sort()).toEqual(
      ['1-unknown.jpg', 'notes.txt', ...filesOf(firstWeek + 1), ...filesOf(firstWeek + 2)].sort(),
    )
  })

  it('keeps the newest saved picture of every slot when another slot prunes', async () => {
    const week = weekIndexOf(currentTime)
    const oldPortrait = Buffer.from([0xff, 0xd8, 1])
    writeFileSync(join(directory, `${week - 2}-landscape.jpg`), Buffer.from([0xff, 0xd8, 2]))
    writeFileSync(join(directory, `${week - 2}-portrait.jpg`), oldPortrait)
    const service = createService()

    await service.get('landscape')
    museumDown = true

    expect(await service.get('portrait')).toEqual({ body: oldPortrait, stale: true })
    expect(readdirSync(directory).sort()).toEqual(
      [...filesOf(week), `${week - 2}-portrait.jpg`].sort(),
    )
  })

  it('falls back to the last saved picture, marked stale, when the museum fails', async () => {
    const first = await createService().get('landscape')
    currentTime += 7 * DAY
    museumDown = true
    const onError = vi.fn()
    const result = await createService({ onError }).get('landscape')
    expect(result).toEqual({ body: first?.body, credit: first?.credit, stale: true })
    expect(onError).toHaveBeenCalledOnce()
  })

  it('returns undefined when there is nothing saved and the museum answers HTML', async () => {
    museumDown = true
    expect(await createService().get('landscape')).toBeUndefined()
  })

  it.each([
    ['is not a JPEG', new Uint8Array([0x89, 0x50])],
    ['is larger than 5 MB', Buffer.alloc(5 * 1024 * 1024 + 1, 0xff).fill(0xd8, 1, 2)],
  ])('rejects an image that %s', async (_reason, bytes) => {
    const fetch = vi.fn(async (input: string | URL | Request) =>
      String(input).startsWith(CDN) ? new Response(bytes) : Response.json(catalog),
    )
    const service = createWallPictures({ directory, fetch, now: () => currentTime })
    expect(await service.get('landscape')).toBeUndefined()
    expect(readdirSync(directory)).toEqual([])
  })

  it('waits five minutes before trying a failed fetch again', async () => {
    const service = createService()
    museumDown = true
    await service.get('landscape')
    museumDown = false
    currentTime += 5 * 60 * 1000 - 1
    expect(await service.get('landscape')).toBeUndefined()
    expect(fakeFetch).toHaveBeenCalledTimes(1)
    currentTime += 1
    expect(await service.get('landscape')).toMatchObject({ stale: false })
    expect(fakeFetch).toHaveBeenCalledTimes(3)
  })

  it('keeps serving from memory when the directory cannot be written', async () => {
    const blocked = join(directory, 'blocked')
    writeFileSync(blocked, 'a file where the directory should be')
    const onError = vi.fn()
    const service = createService({ directory: blocked, onError })
    expect(await service.get('landscape')).toMatchObject({ stale: false })
    expect(await service.get('landscape')).toMatchObject({ stale: false })
    expect(fakeFetch).toHaveBeenCalledTimes(2)
    expect(onError).toHaveBeenCalledOnce()
  })

  it('works only in memory without a directory', async () => {
    const service = createWallPictures({ fetch: fakeFetch, now: () => currentTime })
    const first = await service.get('landscape')
    currentTime += 7 * DAY
    museumDown = true
    expect(await service.get('landscape')).toEqual({
      body: first?.body,
      credit: first?.credit,
      stale: true,
    })
  })

  it('keeps each stale picture with its own credit', async () => {
    const week = weekIndexOf(currentTime)
    await createService().get('landscape')
    currentTime += 7 * DAY
    museumDown = true
    const result = await createService().get('landscape')
    expect(result?.credit).toEqual(expectedCredit(week))
    expect(JSON.parse(readFileSync(join(directory, creditName(week)), 'utf8'))).toEqual(
      expectedCredit(week),
    )
  })

  it('downloads again a saved picture that has no credit', async () => {
    const week = weekIndexOf(currentTime)
    writeFileSync(join(directory, fileName(week)), Buffer.from([0xff, 0xd8, 9]))
    expect(await createService().get('landscape')).toEqual({
      body: expectedImage(week),
      credit: expectedCredit(week),
      stale: false,
    })
    expect(readdirSync(directory).sort()).toEqual(filesOf(week))
  })

  it('serves a saved picture without a credit when the museum is down', async () => {
    const body = Buffer.from([0xff, 0xd8, 9])
    writeFileSync(join(directory, fileName(weekIndexOf(currentTime))), body)
    museumDown = true
    expect(await createService().get('landscape')).toEqual({ body, stale: false })
  })

  it('ignores a leftover temporary file', async () => {
    const week = weekIndexOf(currentTime)
    writeFileSync(join(directory, `${fileName(week)}.tmp`), Buffer.from([0xff, 0xd8]))
    museumDown = true
    expect(await createService().get('landscape')).toBeUndefined()
  })
})

// one artwork of each shape, twice, so that a new edition has something else to show
const everyShape = {
  data: [
    '900x600',
    '600x900',
    '900x900',
    '900x300',
    '900x600',
    '600x900',
    '900x900',
    '900x300',
  ].map((size, id) => {
    const [width, height] = size.split('x')
    return {
      id,
      title: `Painting ${id}`,
      technique: 'oil on canvas',
      images: { web: { url: `${CDN}/${id}.jpg`, width, height, filesize: '1000' } },
    }
  }),
}

describe('refresh', () => {
  const HOUR = 60 * 60 * 1000

  beforeEach(() => {
    fakeFetch.mockImplementation(async (input) => {
      if (museumDown) return new Response('down', { status: 503 })
      const url = String(input)
      return url.startsWith(CDN) ? new Response(imageBytes(url)) : Response.json(everyShape)
    })
  })

  it('puts up other pictures and counts the week from that moment', async () => {
    const service = createService()
    const before = await service.get('landscape')

    expect(await service.refresh()).toMatchObject({ ok: true })

    expect((await service.get('landscape'))?.body).not.toEqual(before?.body)
    expect(await service.status()).toMatchObject({
      nextChangeAt: START + 7 * DAY,
      refreshAvailableAt: START + HOUR,
    })
    expect(readdirSync(directory).filter((name) => name.endsWith('.jpg'))).toHaveLength(4)
  })

  it('keeps the new week across a restart', async () => {
    await createService().refresh()
    currentTime += 6 * DAY
    const restarted = createService()

    expect((await restarted.status()).nextChangeAt).toBe(START + 7 * DAY)
  })

  it('can only be asked again after an hour', async () => {
    const service = createService()
    await service.refresh()
    currentTime += HOUR - 1

    expect(await service.refresh()).toEqual({ ok: false, error: 'RATE_LIMITED' })
    currentTime += 1
    expect(await service.refresh()).toMatchObject({ ok: true })
  })

  it('keeps the current pictures when the museum fails', async () => {
    const service = createService()
    const before = await service.get('landscape')
    const status = await service.status()
    museumDown = true

    expect(await service.refresh()).toEqual({ ok: false, error: 'UNAVAILABLE' })

    expect((await service.get('landscape'))?.body).toEqual(before?.body)
    expect(await service.status()).toEqual(status)
  })
})
