import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { buildApp } from './app.ts'
import { SqliteTeamStore } from './db/sqlite-team-store.ts'

function numberFromEnvironment(name: string): number | undefined {
  const raw = process.env[name]
  if (!raw) return undefined
  const value = Number(raw)
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${name} must be a positive integer`)
  return value
}

const port = Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? '0.0.0.0'

// In a container WEB_DIST_DIR points at the built frontend; locally it is found next to the monorepo apps.
const webRoot = resolve(process.env.WEB_DIST_DIR ?? resolve(import.meta.dirname, '../../web/dist'))

// Without DATABASE_PATH teams live in memory and vanish on restart, like rooms.
const databasePath = process.env.DATABASE_PATH
if (databasePath) mkdirSync(dirname(resolve(databasePath)), { recursive: true })

const { app } = buildApp({
  logger: true,
  teamStore: databasePath ? new SqliteTeamStore(databasePath) : undefined,
  webRoot: existsSync(webRoot) ? webRoot : undefined,
  publicUrl: process.env.PUBLIC_URL,
  accessCode: process.env.ACCESS_CODE,
  maxRooms: numberFromEnvironment('MAX_ROOMS'),
  wallPicturesDirectory: process.env.WALL_PICTURES_PATH,
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    app.close().finally(() => process.exit(0))
  })
}

await app.listen({ port, host })
