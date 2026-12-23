import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  ERROR_CODE,
  WALL_PICTURE_REFRESH_COOLDOWN_MS,
  WALL_PICTURE_SLOTS,
  type WallPictureSlot,
} from '@sprintkit/shared'
import { type Credit, parseStoredCredit } from './credit.ts'
import {
  type Artwork,
  CALENDAR_ROTATION,
  editionAt,
  MAX_IMAGE_BYTES,
  nextChangeAfter,
  parseArtworks,
  pickArtwork,
  type Rotation,
} from './selection.ts'

const CATALOG_URL =
  'https://openaccess-api.clevelandart.org/api/artworks/?cc0=1&has_image=1&type=Painting&medium=oil&limit=1000&fields=id,images,technique,title,creators,creation_date,url'
// The whole collection takes several seconds to list.
const CATALOG_TIMEOUT_MS = 30_000
const IMAGE_TIMEOUT_MS = 10_000
const RETRY_DELAY_MS = 5 * 60 * 1000
const SAVED_FILE_PATTERN = new RegExp(`^(\\d+)-(${WALL_PICTURE_SLOTS.join('|')})\\.jpg$`)

interface Picture {
  body: Buffer
  credit?: Credit
}

export interface WallPicture extends Picture {
  stale: boolean
}

export interface RotationStatus {
  edition: number
  nextChangeAt: number
  refreshAvailableAt: number
}

export type RefreshOutcome =
  | { ok: true; edition: number }
  | { ok: false; error: typeof ERROR_CODE.rateLimited | typeof ERROR_CODE.unavailable }

export interface WallPictures {
  get(slot: WallPictureSlot): Promise<WallPicture | undefined>
  status(): Promise<RotationStatus>
  /** Downloads a new set ahead of time and starts a new week with it. */
  refresh(): Promise<RefreshOutcome>
}

function parseRotation(text: string): Rotation {
  try {
    const { edition, startedAt, refreshedAt } = Object(JSON.parse(text))
    if ([edition, startedAt, refreshedAt].every(Number.isSafeInteger)) {
      return { edition, startedAt, refreshedAt }
    }
  } catch {
    // Missing or damaged: the calendar weeks still work.
  }
  return CALENDAR_ROTATION
}

interface SavedPicture extends Picture {
  week: number
}

function isAcceptableImage(body: Buffer): boolean {
  return body.length <= MAX_IMAGE_BYTES && body[0] === 0xff && body[1] === 0xd8
}

export function createWallPictures(options: {
  directory?: string
  fetch: typeof fetch
  now: () => number
  onError?: (error: unknown) => void
}): WallPictures {
  const { directory, now, onError } = options
  const memory = new Map<WallPictureSlot, SavedPicture>()
  const failedAt = new Map<WallPictureSlot, number>()
  const pending = new Map<string, Promise<WallPicture | undefined>>()

  let catalog: { week: number; artworks: Promise<Artwork[]> } | undefined
  let rotation: Promise<Rotation> | undefined
  let refreshing = false
  let refreshFailedAt: number | undefined

  function currentRotation(): Promise<Rotation> {
    rotation ??= directory
      ? readFile(join(directory, 'rotation.json'), 'utf8').then(
          parseRotation,
          () => CALENDAR_ROTATION,
        )
      : Promise.resolve(CALENDAR_ROTATION)
    return rotation
  }

  // a slow download of an older set must not take the place of a newer one
  function remember(slot: WallPictureSlot, week: number, picture: Picture): void {
    if ((memory.get(slot)?.week ?? week) <= week) memory.set(slot, { week, ...picture })
  }

  async function request(url: string, timeoutMs: number): Promise<Response> {
    const response = await options.fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) throw new Error(`Museum request failed with status ${response.status}`)
    return response
  }

  async function listArtworks(): Promise<Artwork[]> {
    const body: unknown = await (await request(CATALOG_URL, CATALOG_TIMEOUT_MS)).json()
    const artworks = parseArtworks(body)
    if (artworks.length === 0) throw new Error('The museum catalog lists no usable artwork')
    return artworks
  }

  // The slots share one listing per week; a failed one is dropped so it can be asked again.
  function catalogOf(week: number): Promise<Artwork[]> {
    if (catalog?.week === week) return catalog.artworks
    const artworks = listArtworks()
    catalog = { week, artworks }
    artworks.catch(() => {
      if (catalog?.artworks === artworks) catalog = undefined
    })
    return artworks
  }

  async function download(slot: WallPictureSlot, week: number): Promise<Picture> {
    const artwork = pickArtwork(await catalogOf(week), slot, week)
    if (!artwork) throw new Error(`No artwork available for the ${slot} slot`)
    const body = Buffer.from(await (await request(artwork.url, IMAGE_TIMEOUT_MS)).arrayBuffer())
    if (!isAcceptableImage(body)) throw new Error(`Rejected image from ${artwork.url}`)
    return { body, credit: artwork.credit }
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

  async function readSaved(slot: WallPictureSlot, week: number): Promise<Picture | undefined> {
    if (!directory) return undefined
    const name = join(directory, `${week}-${slot}`)
    const body = await readFile(`${name}.jpg`).catch(() => undefined)
    if (!body || !isAcceptableImage(body)) return undefined
    const stored = await readFile(`${name}.json`, 'utf8').catch(() => '')
    return { body, credit: parseStoredCredit(stored) }
  }

  async function writeAtomically(path: string, content: Buffer | string): Promise<void> {
    await writeFile(`${path}.tmp`, content)
    await rename(`${path}.tmp`, path)
  }

  async function save(slot: WallPictureSlot, week: number, picture: Picture): Promise<void> {
    if (!directory) return
    const name = join(directory, `${week}-${slot}`)
    await mkdir(directory, { recursive: true })
    // Removed first: an interrupted save must not leave a picture under another one's credit.
    await rm(`${name}.json`, { force: true })
    await writeAtomically(`${name}.jpg`, picture.body)
    if (picture.credit) await writeAtomically(`${name}.json`, JSON.stringify(picture.credit))
    const files = await savedFiles()
    // The newest file of each slot stays however old: it is that slot's only fallback.
    const expired = files.filter(
      (file) =>
        file.week < week - 1 &&
        files.some((other) => other.slot === file.slot && other.week > file.week),
    )
    const names = expired.flatMap((file) => [file.name, `${file.week}-${file.slot}.json`])
    await Promise.all(names.map((name) => rm(join(directory, name), { force: true })))
  }

  async function lastSaved(slot: WallPictureSlot): Promise<WallPicture | undefined> {
    const weeks = (await savedFiles())
      .filter((file) => file.slot === slot)
      .map((file) => file.week)
      .sort((a, b) => b - a)
    const remembered = memory.get(slot)
    for (const week of weeks) {
      if (remembered && remembered.week >= week) break
      const saved = await readSaved(slot, week)
      if (saved) return { ...saved, stale: true }
    }
    return remembered && { body: remembered.body, credit: remembered.credit, stale: true }
  }

  async function load(slot: WallPictureSlot, week: number): Promise<WallPicture | undefined> {
    const saved = await readSaved(slot, week)
    if (saved?.credit) {
      remember(slot, week, saved)
      return { ...saved, stale: false }
    }
    // A picture saved without a credit is asked again, and still served if the museum fails.
    const fallback = async () => (saved ? { ...saved, stale: false } : lastSaved(slot))

    const lastFailure = failedAt.get(slot)
    if (lastFailure !== undefined && now() - lastFailure < RETRY_DELAY_MS) return fallback()

    let picture: Picture
    try {
      picture = await download(slot, week)
    } catch (error) {
      failedAt.set(slot, now())
      onError?.(error)
      return fallback()
    }
    failedAt.delete(slot)
    remember(slot, week, picture)
    await save(slot, week, picture).catch((error: unknown) => onError?.(error))
    return { ...picture, stale: false }
  }

  async function replaceAll(edition: number, startedAt: number): Promise<void> {
    // a new listing, so that the museum's latest additions can show up
    catalog = undefined
    const pictures = await Promise.all(
      WALL_PICTURE_SLOTS.map(async (slot) => ({ slot, picture: await download(slot, edition) })),
    )
    const next = { edition, startedAt, refreshedAt: startedAt }
    rotation = Promise.resolve(next)
    failedAt.clear()
    for (const { slot, picture } of pictures) memory.set(slot, { week: edition, ...picture })
    if (!directory) return
    try {
      for (const { slot, picture } of pictures) await save(slot, edition, picture)
      await writeAtomically(join(directory, 'rotation.json'), JSON.stringify(next))
      const older = (await savedFiles()).filter((file) => file.week < edition)
      const names = older.flatMap((file) => [file.name, `${file.week}-${file.slot}.json`])
      await Promise.all(names.map((name) => rm(join(directory, name), { force: true })))
    } catch (error) {
      // The new set is up from memory; only a restart would bring the old one back.
      onError?.(error)
    }
  }

  return {
    async status() {
      const current = await currentRotation()
      const { refreshedAt } = current
      return {
        edition: editionAt(current, now()),
        nextChangeAt: nextChangeAfter(current, now()),
        refreshAvailableAt:
          refreshedAt === null ? 0 : refreshedAt + WALL_PICTURE_REFRESH_COOLDOWN_MS,
      }
    },

    async refresh() {
      const current = await currentRotation()
      const at = now()
      const cooling =
        current.refreshedAt !== null && at - current.refreshedAt < WALL_PICTURE_REFRESH_COOLDOWN_MS
      if (refreshing || cooling) return { ok: false, error: ERROR_CODE.rateLimited }
      // A museum that just failed is left alone for a while, as for the weekly download.
      if (refreshFailedAt !== undefined && at - refreshFailedAt < RETRY_DELAY_MS) {
        return { ok: false, error: ERROR_CODE.unavailable }
      }
      refreshing = true
      const edition = editionAt(current, at) + 1
      try {
        await replaceAll(edition, at)
        return { ok: true, edition }
      } catch (error) {
        refreshFailedAt = at
        onError?.(error)
        return { ok: false, error: ERROR_CODE.unavailable }
      } finally {
        refreshing = false
      }
    },

    async get(slot) {
      const week = editionAt(await currentRotation(), now())
      const remembered = memory.get(slot)
      if (remembered?.week === week) {
        return { body: remembered.body, credit: remembered.credit, stale: false }
      }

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
