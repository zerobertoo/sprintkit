import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import fastifyStatic from '@fastify/static'
import {
  InMemoryRoomStore,
  InMemoryTeamStore,
  type RoomStore,
  type TeamStore,
} from '@sprintkit/room-rules'
import {
  MAX_REACTIONS_PER_PERSON_PER_MINUTE,
  MAX_REACTIONS_PER_ROOM_PER_MINUTE,
  MAX_RETRO_DRAFT_UPDATES_PER_TEN_SECONDS,
  MAX_RETRO_THROWS_PER_PERSON_PER_MINUTE,
  MAX_RETRO_THROWS_PER_ROOM_PER_MINUTE,
  MAX_SEAT_THROWS_PER_TARGET_PER_MINUTE,
  REACTION_COOLDOWN_MS,
  RETRO_THROW_COOLDOWN_MS,
  REVEAL_COUNTDOWN_MS,
  SIGNAL_COOLDOWN_MS,
  WALL_PICTURE_SLOTS,
  WALL_PICTURES_ROUTE,
  type WallPictureCredit,
  type WallPictureListing,
} from '@sprintkit/shared'
import Fastify, { type FastifyReply } from 'fastify'
import { Server } from 'socket.io'
import {
  KeyedMutex,
  newParticipantId,
  newRoomId,
  newToken,
  type PokerServer,
  RateLimiter,
  registerSocketHandlers,
  runMaintenance,
  type SocketDependencies,
  TimerScheduler,
} from './socket/index.ts'
import { registerTeamRoutes } from './team-routes.ts'
import { createWallPictures } from './wall-pictures/service.ts'

export interface AppOptions {
  store?: RoomStore
  // Teams and their song rotation; in memory unless the server is given a database.
  teamStore?: TeamStore
  now?: () => number
  revealHoldMs?: number
  // Zero disables the timer; tests call runMaintenance directly.
  maintenanceIntervalMs?: number
  logger?: boolean
  // Built frontend to serve. Omitted in development, where Vite serves the web app.
  webRoot?: string
  // Public origin of this deployment (for example https://poker.example.com), used in the link preview tags.
  publicUrl?: string
  // When set, creating a room requires this code (joining by link stays open).
  accessCode?: string
  maxRooms?: number
  // Room creations per client address per minute.
  createRoomsPerMinute?: number
  // Socket events per socket per 10 seconds.
  eventsPerTenSeconds?: number
  // Retro draft updates per socket per 10 seconds, counted apart from the other events.
  draftUpdatesPerTenSeconds?: number
  personThrowsPerMinute?: number
  roomThrowsPerMinute?: number
  personReactionsPerMinute?: number
  roomReactionsPerMinute?: number
  // Where the weekly wall pictures are kept; in memory only when omitted.
  wallPicturesDirectory?: string
  fetch?: typeof fetch
}

const DEFAULT_MAX_ROOMS = 1_000
const DEFAULT_CREATE_ROOMS_PER_MINUTE = 10
const DEFAULT_EVENTS_PER_TEN_SECONDS = 60
// Payloads are a name, a card or a token: a few hundred bytes. The default (1 MB) only helps an attacker.
const MAX_SOCKET_PAYLOAD_BYTES = 4_096

const DEFAULT_MAINTENANCE_INTERVAL_MS = 5_000
const HASHED_ASSETS_DIRECTORY = '/assets/'
const PUBLIC_URL_PLACEHOLDER = '__PUBLIC_URL__'
// Room and team links are secrets: they must never show up in search results.
const PRIVATE_PATH_PREFIXES = ['/r/', '/t/', '/a/']

// Without a public URL the tags fall back to root-relative paths, which still work for the page itself.
function normalizePublicUrl(publicUrl: string | undefined): string {
  return (publicUrl ?? '').trim().replace(/\/+$/, '')
}

export function buildApp(options: AppOptions = {}) {
  // Only for the address in the request logs: the limits go through clientAddressFrom.
  const app = Fastify({
    logger: options.logger ?? false,
    trustProxy: 'loopback, linklocal, uniquelocal',
  })
  const io: PokerServer = new Server(app.server, {
    serveClient: false,
    maxHttpBufferSize: MAX_SOCKET_PAYLOAD_BYTES,
  })
  const now = options.now ?? Date.now

  const wallPictures = createWallPictures({
    directory: options.wallPicturesDirectory,
    fetch: options.fetch ?? globalThis.fetch,
    now,
    onError: (error) => app.log.warn({ err: error }, 'Wall picture refresh failed'),
  })
  const dependencies: SocketDependencies = {
    io,
    wallPictures,
    store: options.store ?? new InMemoryRoomStore(),
    mutex: new KeyedMutex(),
    timers: new TimerScheduler(),
    logger: app.log,
    now,
    revealHoldMs: options.revealHoldMs ?? REVEAL_COUNTDOWN_MS,
    newRoomId,
    newParticipantId,
    newToken,
    limits: {
      maxRooms: options.maxRooms ?? DEFAULT_MAX_ROOMS,
      createRoomLimiter: new RateLimiter(
        options.createRoomsPerMinute ?? DEFAULT_CREATE_ROOMS_PER_MINUTE,
        60_000,
        now,
      ),
      eventLimiter: new RateLimiter(
        options.eventsPerTenSeconds ?? DEFAULT_EVENTS_PER_TEN_SECONDS,
        10_000,
        now,
      ),
      draftLimiter: new RateLimiter(
        options.draftUpdatesPerTenSeconds ?? MAX_RETRO_DRAFT_UPDATES_PER_TEN_SECONDS,
        10_000,
        now,
      ),
      throwCooldownLimiter: new RateLimiter(1, RETRO_THROW_COOLDOWN_MS, now),
      throwMinuteLimiter: new RateLimiter(
        options.personThrowsPerMinute ?? MAX_RETRO_THROWS_PER_PERSON_PER_MINUTE,
        60_000,
        now,
      ),
      roomThrowLimiter: new RateLimiter(
        options.roomThrowsPerMinute ?? MAX_RETRO_THROWS_PER_ROOM_PER_MINUTE,
        60_000,
        now,
      ),
      seatThrowTargetLimiter: new RateLimiter(MAX_SEAT_THROWS_PER_TARGET_PER_MINUTE, 60_000, now),
      reactionCooldownLimiter: new RateLimiter(1, REACTION_COOLDOWN_MS, now),
      reactionMinuteLimiter: new RateLimiter(
        options.personReactionsPerMinute ?? MAX_REACTIONS_PER_PERSON_PER_MINUTE,
        60_000,
        now,
      ),
      roomReactionLimiter: new RateLimiter(
        options.roomReactionsPerMinute ?? MAX_REACTIONS_PER_ROOM_PER_MINUTE,
        60_000,
        now,
      ),
      signalCooldownLimiter: new RateLimiter(1, SIGNAL_COOLDOWN_MS, now),
      accessCode: options.accessCode || undefined,
    },
  }
  registerSocketHandlers(dependencies)

  const teamStore = options.teamStore ?? new InMemoryTeamStore()
  registerTeamRoutes(app, {
    store: teamStore,
    now,
    createLimiter: new RateLimiter(
      options.createRoomsPerMinute ?? DEFAULT_CREATE_ROOMS_PER_MINUTE,
      60_000,
      now,
    ),
    accessCode: options.accessCode || undefined,
  })

  // 'unsafe-inline' for styles only: Tailwind output is a file, but motion sets inline style attributes.
  const contentSecurityPolicy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    'frame-src https://www.youtube-nocookie.com',
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
  app.addHook('onSend', async (_request, reply) => {
    reply.header('x-content-type-options', 'nosniff')
    reply.header('referrer-policy', 'no-referrer')
    reply.header('content-security-policy', contentSecurityPolicy)
  })

  app.get('/health', async () => ({ status: 'ok' }))

  app.get(WALL_PICTURES_ROUTE, async (_request, reply): Promise<WallPictureListing> => {
    const status = await wallPictures.status()
    const credits = await Promise.all(
      WALL_PICTURE_SLOTS.map(async (slot): Promise<WallPictureCredit[]> => {
        const credit = (await wallPictures.get(slot))?.credit
        return credit ? [{ slot, ...credit }] : []
      }),
    )
    reply.header('cache-control', 'no-store')
    return { pictures: credits.flat(), ...status }
  })
  app.get<{ Params: { slot: string } }>(`${WALL_PICTURES_ROUTE}/:slot`, async (request, reply) => {
    const slot = WALL_PICTURE_SLOTS.find((candidate) => candidate === request.params.slot)
    if (!slot) return reply.code(404).send({ error: 'Not Found' })
    const { edition } = await wallPictures.status()
    const picture = await wallPictures.get(slot)
    if (!picture) {
      return reply.code(502).header('cache-control', 'no-store').send({ error: 'Bad Gateway' })
    }
    reply.type('image/jpeg')
    // An older picture is only a stand-in, so browsers ask again soon.
    if (picture.stale)
      return reply.header('cache-control', 'public, max-age=300').send(picture.body)
    // Asked about every time, since a refresh can change it at any moment.
    const tag = `"${edition}-${slot}"`
    reply.header('cache-control', 'public, no-cache').header('etag', tag)
    if (request.headers['if-none-match'] === tag) return reply.code(304).send()
    return reply.send(picture.body)
  })

  if (options.webRoot) {
    if (!existsSync(join(options.webRoot, 'index.html'))) {
      throw new Error(`No built web app found in ${options.webRoot}. Run "pnpm build" first.`)
    }
    // Read once: the shell is the same for every request, only the public URL is filled in.
    const indexHtml = readFileSync(join(options.webRoot, 'index.html'), 'utf8').replaceAll(
      PUBLIC_URL_PLACEHOLDER,
      normalizePublicUrl(options.publicUrl),
    )
    app.register(fastifyStatic, {
      root: options.webRoot,
      index: false,
      cacheControl: false,
      setHeaders(response, filePath) {
        const hashed = filePath.replaceAll('\\', '/').includes(HASHED_ASSETS_DIRECTORY)
        response.header(
          'cache-control',
          hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
        )
      },
    })
    const sendAppShell = (path: string, reply: FastifyReply) => {
      reply.type('text/html; charset=utf-8').header('cache-control', 'no-cache')
      // Rooms are private by link: they must never show up in search results.
      if (PRIVATE_PATH_PREFIXES.some((prefix) => path.startsWith(prefix)))
        reply.header('x-robots-tag', 'noindex, nofollow')
      return reply.send(indexHtml)
    }
    // fastify-static would answer 403 for the bare directory, so the root is served here.
    app.get('/', (_request, reply) => sendAppShell('/', reply))
    // Room links like /r/abc are client routes: anything that is not a file falls back to the SPA.
    app.setNotFoundHandler((request, reply) => {
      const path = request.url.split('?')[0] ?? ''
      const looksLikeFile = /\.[a-z0-9]+$/i.test(path)
      if (
        request.method !== 'GET' ||
        looksLikeFile ||
        path.startsWith('/socket.io') ||
        path.startsWith('/api/')
      ) {
        return reply.code(404).send({ error: 'Not Found' })
      }
      return sendAppShell(path, reply)
    })
  }

  const intervalMs = options.maintenanceIntervalMs ?? DEFAULT_MAINTENANCE_INTERVAL_MS
  const timer =
    intervalMs > 0
      ? setInterval(() => {
          runMaintenance(dependencies).catch((error: unknown) => {
            app.log.error({ err: error }, 'Maintenance run failed')
          })
        }, intervalMs)
      : undefined
  timer?.unref()

  app.addHook('onClose', async () => {
    clearInterval(timer)
    dependencies.timers.cancelAll()
    await io.close()
    teamStore.close()
  })

  return { app, io, runMaintenance: () => runMaintenance(dependencies) }
}
