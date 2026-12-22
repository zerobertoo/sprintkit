import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { WALL_PICTURE_SLOTS, type WallPictureSlot } from '@sprintkit/shared'
import { MAX_IMAGE_BYTES, parseArtworks, pickArtwork, weekIndexOf } from './selection.ts'

const CATALOG_URL =
  'https://openaccess-api.clevelandart.org/api/artworks/?cc0=1&has_image=1&type=Painting&highlight=1&limit=100&fields=id,images'
const REQUEST_TIMEOUT_MS = 10_000
const RETRY_DELAY_MS = 5 * 60 * 1000
const SAVED_FILE_PATTERN = new RegExp(`^(\\d+)-(${WALL_PICTURE_SLOTS.join('|')})\\.jpg$`)

export interface WallPicture {
  body: Buffer
  stale: boolean
}

interface SavedPicture {
  week: number
  body: Buffer
}

function isAcceptableImage(body: Buffer): boolean {
  return body.length <= MAX_IMAGE_BYTES && body[0] === 0xff && body[1] === 0xd8
}

export function createWallPictures(options: {
  directory?: string
  fetch: typeof fetch
  now: () => number
  onError?: (error: unknown) => void
}): { get(slot: WallPictureSlot): Promise<WallPicture | undefined> } {
  const { directory, now, onError } = options
  const memory = new Map<WallPictureSlot, SavedPicture>()
  const failedAt = new Map<WallPictureSlot, number>()
  const pending = new Map<string, Promise<WallPicture | undefined>>()

  async function request(url: string): Promise<Response> {
    const response = await options.fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`Museum request failed with status ${response.status}`)
    return response
  }

  async function download(slot: WallPictureSlot, week: number): Promise<Buffer> {
    const catalog: unknown = await (await request(CATALOG_URL)).json()
    const artwork = pickArtwork(parseArtworks(catalog), slot, week)
    if (!artwork) throw new Error(`No artwork available for the ${slot} slot`)
    const body = Buffer.from(await (await request(artwork.url)).arrayBuffer())
    if (!isAcceptableImage(body)) throw new Error(`Rejected image from ${artwork.url}`)
    return body
  }

  async function savedFiles() {
    if (!directory) return []
    // A directory that does not exist yet only means nothing was saved.
    const names = await readdir(directory).catch(() => [])
    return names.flatMap((name) => {
      const match = SAVED_FILE_PATTERN.exec(name)
      return match ? [{ name, week: Number(match[1]), slot: match[2] }] : []
    })
  }

  async function readSaved(slot: WallPictureSlot, week: number): Promise<Buffer | undefined> {
    if (!directory) return undefined
    const body = await readFile(join(directory, `${week}-${slot}.jpg`)).catch(() => undefined)
    return body && isAcceptableImage(body) ? body : undefined
  }

  async function save(slot: WallPictureSlot, week: number, body: Buffer): Promise<void> {
    if (!directory) return
    const path = join(directory, `${week}-${slot}.jpg`)
    await mkdir(directory, { recursive: true })
    await writeFile(`${path}.tmp`, body)
    await rename(`${path}.tmp`, path)
    const files = await savedFiles()
    // The newest file of each slot stays however old: it is that slot's only fallback.
    const expired = files.filter(
      (file) =>
        file.week < week - 1 &&
        files.some((other) => other.slot === file.slot && other.week > file.week),
    )
    await Promise.all(expired.map((file) => rm(join(directory, file.name), { force: true })))
  }

  async function lastSaved(slot: WallPictureSlot): Promise<WallPicture | undefined> {
    const weeks = (await savedFiles())
      .filter((file) => file.slot === slot)
      .map((file) => file.week)
      .sort((a, b) => b - a)
    const remembered = memory.get(slot)
    for (const week of weeks) {
      if (remembered && remembered.week >= week) break
      const body = await readSaved(slot, week)
      if (body) return { body, stale: true }
    }
    return remembered && { body: remembered.body, stale: true }
  }

  async function load(slot: WallPictureSlot, week: number): Promise<WallPicture | undefined> {
    const saved = await readSaved(slot, week)
    if (saved) {
      memory.set(slot, { week, body: saved })
      return { body: saved, stale: false }
    }

    const lastFailure = failedAt.get(slot)
    if (lastFailure !== undefined && now() - lastFailure < RETRY_DELAY_MS) return lastSaved(slot)

    let body: Buffer
    try {
      body = await download(slot, week)
    } catch (error) {
      failedAt.set(slot, now())
      onError?.(error)
      return lastSaved(slot)
    }
    failedAt.delete(slot)
    memory.set(slot, { week, body })
    await save(slot, week, body).catch((error: unknown) => onError?.(error))
    return { body, stale: false }
  }

  return {
    async get(slot) {
      const week = weekIndexOf(now())
      const remembered = memory.get(slot)
      if (remembered?.week === week) return { body: remembered.body, stale: false }

      const key = `${week}-${slot}`
      let loading = pending.get(key)
      if (!loading) {
        loading = load(slot, week).finally(() => pending.delete(key))
        pending.set(key, loading)
      }
      return loading
    },
  }
}
