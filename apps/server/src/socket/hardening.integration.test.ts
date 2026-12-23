import type { ClientToServerEvents, ServerToClientEvents } from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it } from 'vitest'
import { type AppOptions, buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

const openSockets: ClientSocket[] = []
const openApps: Array<ReturnType<typeof buildApp>> = []

async function startServer(options: AppOptions = {}) {
  const server = buildApp({ maintenanceIntervalMs: 0, revealHoldMs: 0, ...options })
  openApps.push(server)
  await server.app.listen({ port: 0, host: '127.0.0.1' })
  const address = server.app.server.address()
  if (!address || typeof address === 'string') throw new Error('Server has no TCP address')
  const url = `http://127.0.0.1:${address.port}`

  return {
    ...server,
    async connectClient(extraHeaders?: Record<string, string>): Promise<ClientSocket> {
      const socket: ClientSocket = connect(url, {
        transports: ['websocket'],
        forceNew: true,
        extraHeaders,
      })
      openSockets.push(socket)
      await new Promise<void>((resolve) => socket.once('connect', () => resolve()))
      return socket
    },
  }
}

afterEach(async () => {
  for (const socket of openSockets.splice(0)) socket.disconnect()
  for (const server of openApps.splice(0)) await server.app.close()
})

describe('access code', () => {
  it('lets anyone create a room when no code is configured', async () => {
    const server = await startServer()
    const client = await server.connectClient()
    const result = await client.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci' })
    expect(result.ok).toBe(true)
  })

  it('refuses room creation without the right code', async () => {
    const server = await startServer({ accessCode: 'sesame' })
    const client = await server.connectClient()

    expect(await client.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci' })).toEqual({
      ok: false,
      error: 'UNAUTHORIZED',
    })
    expect(
      await client.emitWithAck('room:create', {
        name: 'Ana',
        deck: 'fibonacci',
        accessCode: 'wrong',
      }),
    ).toEqual({ ok: false, error: 'UNAUTHORIZED' })
  })

  it('counts wrong codes against the creation limit, so the code cannot be guessed', async () => {
    const server = await startServer({ accessCode: 'sesame', createRoomsPerMinute: 1 })
    const client = await server.connectClient()
    const create = (accessCode: string) =>
      client.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci', accessCode })

    expect(await create('wrong')).toEqual({ ok: false, error: 'UNAUTHORIZED' })
    expect(await create('sesame')).toEqual({ ok: false, error: 'RATE_LIMITED' })
  })

  it('creates the room with the right code, and joining by link needs no code', async () => {
    const server = await startServer({ accessCode: 'sesame' })
    const ana = await server.connectClient()
    const created = await ana.emitWithAck('room:create', {
      name: 'Ana',
      deck: 'fibonacci',
      accessCode: 'sesame',
    })
    if (!created.ok) throw new Error('expected the room to be created')

    const bia = await server.connectClient()
    const joined = await bia.emitWithAck('room:join', { roomId: created.data.roomId, name: 'Bia' })
    expect(joined.ok).toBe(true)
  })
})

describe('limits', () => {
  it('stops creating rooms once the total is reached', async () => {
    const server = await startServer({ maxRooms: 1 })
    const first = await server.connectClient()
    const second = await server.connectClient()

    expect((await first.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci' })).ok).toBe(
      true,
    )
    expect(await second.emitWithAck('room:create', { name: 'Bia', deck: 'fibonacci' })).toEqual({
      ok: false,
      error: 'RATE_LIMITED',
    })
  })

  it('limits how many rooms one address creates per minute', async () => {
    const server = await startServer({ createRoomsPerMinute: 2 })
    const results = []
    for (let attempt = 0; attempt < 3; attempt++) {
      const client = await server.connectClient()
      results.push(await client.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci' }))
    }
    expect(results.map((result) => result.ok)).toEqual([true, true, false])
    expect(results[2]).toEqual({ ok: false, error: 'RATE_LIMITED' })
  })

  it('gives each client behind the proxy its own room budget', async () => {
    const server = await startServer({ createRoomsPerMinute: 1 })
    const create = async (forwardedFor: string) => {
      const client = await server.connectClient({ 'x-forwarded-for': forwardedFor })
      return (await client.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci' })).ok
    }

    expect(await create('203.0.113.1')).toBe(true)
    expect(await create('203.0.113.2')).toBe(true)
    expect(await create('198.51.100.9, 203.0.113.1')).toBe(false)
  })

  it('throttles a socket that floods events', async () => {
    const server = await startServer({ eventsPerTenSeconds: 3 })
    const client = await server.connectClient()
    await client.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci' })

    const results = []
    for (let attempt = 0; attempt < 4; attempt++) {
      results.push(await client.emitWithAck('vote:cast', { card: '5' }))
    }
    expect(results.at(-1)).toEqual({ ok: false, error: 'RATE_LIMITED' })
  })

  it('drops oversized payloads instead of parsing them', async () => {
    const server = await startServer()
    const client = await server.connectClient()
    const disconnected = new Promise<void>((resolve) => client.once('disconnect', () => resolve()))
    client.emit('room:create', { name: 'x'.repeat(20_000), deck: 'fibonacci' }, () => {})
    await disconnected
    expect(client.connected).toBe(false)
  })
})

describe('security headers', () => {
  it('are set on every response', async () => {
    const server = await startServer()
    const response = await server.app.inject({ url: '/health' })
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['referrer-policy']).toBe('no-referrer')
    expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'")
  })

  it('lets the page embed only the privacy-friendly YouTube player and loads no outside script', async () => {
    const server = await startServer()
    const response = await server.app.inject({ url: '/health' })
    const policy = String(response.headers['content-security-policy'])
    expect(policy).toContain('frame-src https://www.youtube-nocookie.com;')
    expect(policy).toContain("script-src 'self';")
  })
})
