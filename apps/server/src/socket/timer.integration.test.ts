import type {
  ClientToServerEvents,
  PokerRoomView,
  ServerToClientEvents,
  Session,
} from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

interface Client {
  socket: ClientSocket
  states: PokerRoomView[]
  session: Session
}

const openSockets: ClientSocket[] = []
const openApps: Array<ReturnType<typeof buildApp>> = []

async function startServer(now: () => number) {
  const server = buildApp({ maintenanceIntervalMs: 0, revealHoldMs: 0, now })
  openApps.push(server)
  await server.app.listen({ port: 0, host: '127.0.0.1' })
  const address = server.app.server.address()
  if (!address || typeof address === 'string') throw new Error('Server has no TCP address')
  return `http://127.0.0.1:${address.port}`
}

async function enter(url: string, roomId?: string): Promise<Client> {
  const socket: ClientSocket = connect(url, { transports: ['websocket'], forceNew: true })
  openSockets.push(socket)
  const states: PokerRoomView[] = []
  socket.on('room:state', (view) => {
    if (view.kind === 'poker') states.push(view)
  })
  await new Promise<void>((resolve) => socket.once('connect', () => resolve()))

  const result = roomId
    ? await socket.emitWithAck('room:join', { roomId, name: 'Bia' })
    : await socket.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci' })
  if (!result.ok) throw new Error(`Could not enter the room: ${result.error}`)
  return { socket, states, session: result.data }
}

const latest = (client: Client): PokerRoomView => {
  const view = client.states.at(-1)
  if (!view) throw new Error('No room state received yet')
  return view
}

afterEach(async () => {
  vi.useRealTimers()
  for (const socket of openSockets.splice(0)) socket.disconnect()
  for (const server of openApps.splice(0)) await server.app.close()
})

describe('round timer', () => {
  it('reaches everyone with the server clock, and only the facilitator can start it', async () => {
    const url = await startServer(() => 1_000_000)
    const ana = await enter(url)
    const bia = await enter(url, ana.session.roomId)

    expect(await bia.socket.emitWithAck('timer:start', { seconds: 60 })).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    expect(await ana.socket.emitWithAck('timer:start', { seconds: 60 })).toEqual({ ok: true })

    await vi.waitFor(() => expect(latest(bia).timer).not.toBeNull())
    expect(latest(bia).timer).toEqual({
      durationMs: 60_000,
      endsAt: 1_060_000,
      serverNow: 1_000_000,
    })
  })

  it('adds a minute for everyone, and only the facilitator can', async () => {
    const url = await startServer(() => 1_000_000)
    const ana = await enter(url)
    const bia = await enter(url, ana.session.roomId)
    await ana.socket.emitWithAck('timer:start', { seconds: 60 })
    await vi.waitFor(() => expect(latest(bia).timer).not.toBeNull())

    expect(await bia.socket.emitWithAck('timer:extend', { seconds: 60 })).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    expect(await ana.socket.emitWithAck('timer:extend', { seconds: 60 })).toEqual({ ok: true })
    await vi.waitFor(() => expect(latest(bia).timer?.durationMs).toBe(120_000))
    expect(latest(bia).timer?.endsAt).toBe(1_120_000)

    expect(await ana.socket.emitWithAck('timer:extend', { seconds: 0 })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('rejects durations outside the limits', async () => {
    const url = await startServer(() => 0)
    const ana = await enter(url)
    expect(await ana.socket.emitWithAck('timer:start', { seconds: 5 })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(await ana.socket.emitWithAck('timer:start', { seconds: 'soon' as never })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('stops on demand and ends with the reveal', async () => {
    const url = await startServer(() => 0)
    const ana = await enter(url)
    await ana.socket.emitWithAck('timer:start', { seconds: 60 })
    await vi.waitFor(() => expect(latest(ana).timer).not.toBeNull())

    await ana.socket.emitWithAck('timer:stop')
    await vi.waitFor(() => expect(latest(ana).timer).toBeNull())

    await ana.socket.emitWithAck('timer:start', { seconds: 60 })
    await vi.waitFor(() => expect(latest(ana).timer).not.toBeNull())
    await ana.socket.emitWithAck('vote:cast', { card: '5' })
    await ana.socket.emitWithAck('round:reveal')
    await vi.waitFor(() => expect(latest(ana).phase).toBe('revealed'))
    expect(latest(ana).timer).toBeNull()
  })

  it('schedules another wake-up when the first one fires early', async () => {
    let time = 1_000_000
    const url = await startServer(() => time)
    const ana = await enter(url)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await ana.socket.emitWithAck('timer:start', { seconds: 10 })
    await vi.waitFor(() => expect(latest(ana).timer).not.toBeNull())

    time = 1_009_999
    await vi.advanceTimersByTimeAsync(10_000)
    time = 1_010_000
    await vi.advanceTimersByTimeAsync(1)

    await vi.waitFor(() => expect(latest(ana).timer).toBeNull())
  })

  it('announces the end of each room on time, without waiting for the maintenance run', async () => {
    let time = 1_000_000
    const url = await startServer(() => time)
    const ana = await enter(url)
    const caio = await enter(url)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await ana.socket.emitWithAck('timer:start', { seconds: 10 })
    await caio.socket.emitWithAck('timer:start', { seconds: 20 })
    await vi.waitFor(() => expect(latest(ana).timer).not.toBeNull())
    await vi.waitFor(() => expect(latest(caio).timer).not.toBeNull())

    time = 1_010_000
    await vi.advanceTimersByTimeAsync(10_000)
    await vi.waitFor(() => expect(latest(ana).timer).toBeNull())
    expect(latest(ana).phase).toBe('voting')
    expect(latest(caio).timer).not.toBeNull()

    time = 1_020_000
    await vi.advanceTimersByTimeAsync(10_000)
    await vi.waitFor(() => expect(latest(caio).timer).toBeNull())
  })
})
