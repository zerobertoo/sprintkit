import { ABSENT_PARTICIPANT_TTL_MS, InMemoryRoomStore } from '@sprintkit/room-rules'
import {
  type Ack,
  type ClientToServerEvents,
  hasPhase,
  PHASE,
  type PokerRoomView,
  type ServerToClientEvents,
  type Session,
} from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { type AppOptions, buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

class TestClient {
  readonly states: PokerRoomView[] = []
  session: Session | null = null

  readonly socket: ClientSocket

  private constructor(socket: ClientSocket) {
    this.socket = socket
    socket.on('room:state', (view) => {
      if (view.kind === 'poker') this.states.push(view)
    })
  }

  static async connect(url: string): Promise<TestClient> {
    const socket: ClientSocket = connect(url, { transports: ['websocket'], forceNew: true })
    const client = new TestClient(socket)
    await new Promise<void>((resolve) => socket.once('connect', () => resolve()))
    return client
  }

  async createRoom(name: string, deck: 'fibonacci' | 'tshirt' = 'fibonacci') {
    const result = await this.socket.emitWithAck('room:create', { name, deck })
    if (result.ok) this.session = result.data
    return result
  }

  async createCustomRoom(name: string, customCards: string[]) {
    const result = await this.socket.emitWithAck('room:create', {
      name,
      deck: 'custom',
      customCards,
    })
    if (result.ok) this.session = result.data
    return result
  }

  async joinRoom(roomId: string, name: string, token?: string) {
    const result = await this.socket.emitWithAck('room:join', { roomId, name, token })
    if (result.ok) this.session = result.data
    return result
  }

  vote(card: string | null): Promise<Ack> {
    return this.socket.emitWithAck('vote:cast', { card })
  }

  reveal(): Promise<Ack> {
    return this.socket.emitWithAck('round:reveal')
  }

  reset(): Promise<Ack> {
    return this.socket.emitWithAck('round:reset')
  }

  get latest(): PokerRoomView {
    const view = this.states.at(-1)
    if (!view) throw new Error('No room state received yet')
    return view
  }

  get id(): string {
    if (!this.session) throw new Error('Client has no session')
    return this.session.participantId
  }

  disconnect(): void {
    this.socket.disconnect()
  }
}

const openClients: TestClient[] = []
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
    url,
    async connectClient() {
      const client = await TestClient.connect(url)
      openClients.push(client)
      return client
    },
  }
}

function ids(view: PokerRoomView) {
  return view.participants.map(({ id }) => id)
}

afterEach(async () => {
  for (const client of openClients.splice(0)) client.disconnect()
  for (const server of openApps.splice(0)) await server.app.close()
})

describe('GET /health', () => {
  it('answers ok on the same server that hosts Socket.IO', async () => {
    const { app } = await startServer()
    const response = await app.inject({ url: '/health' })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ok' })
  })
})

describe('custom deck', () => {
  it('lets the room vote only on the cards the facilitator chose and averages them', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const bia = await server.connectClient()

    const created = await ana.createCustomRoom('Ana', ['3', '6', '9', '?'])
    if (!created.ok) throw new Error('room not created')
    await bia.joinRoom(created.data.roomId, 'Bia')

    expect(ana.latest.cards).toEqual(['3', '6', '9', '?'])
    expect(await ana.vote('5')).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect((await ana.vote('3')).ok).toBe(true)
    expect((await bia.vote('9')).ok).toBe(true)
    expect((await ana.reveal()).ok).toBe(true)

    await vi.waitFor(() => {
      const view = ana.latest
      if (!hasPhase(view, PHASE.revealed)) throw new Error('not revealed yet')
      expect(view.results.average).toBe(6)
    })
  })

  it('refuses a custom deck without a valid list of cards', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    expect(await ana.createCustomRoom('Ana', ['1'])).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(await ana.createCustomRoom('Ana', ['1', '1'])).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })
})

describe('hidden votes', () => {
  it('never reach another client before the reveal, and tokens never leave the server', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const bia = await server.connectClient()

    const created = await ana.createRoom('Ana')
    expect(created.ok).toBe(true)
    const roomId = ana.session?.roomId ?? ''
    expect((await bia.joinRoom(roomId, 'Bia')).ok).toBe(true)

    expect((await ana.vote('13')).ok).toBe(true)
    await vi.waitFor(() => {
      expect(bia.latest.participants.find(({ id }) => id === ana.id)?.hasVoted).toBe(true)
    })

    expect((await bia.vote('5')).ok).toBe(true)
    await vi.waitFor(() => {
      expect(ana.latest.participants.find(({ id }) => id === bia.id)?.hasVoted).toBe(true)
    })

    for (const state of bia.states) {
      expect(state.phase).toBe('voting')
      expect('votes' in state).toBe(false)
      expect(JSON.stringify({ ...state, cards: [] })).not.toContain('"13"')
    }
    for (const state of ana.states) {
      expect('votes' in state).toBe(false)
      expect(JSON.stringify({ ...state, cards: [] })).not.toContain('"5"')
    }
    expect(bia.latest.viewerVote).toBe('5')
    expect(ana.latest.viewerVote).toBe('13')

    const everythingReceived = JSON.stringify([...ana.states, ...bia.states])
    expect(everythingReceived).not.toContain(ana.session?.token)
    expect(everythingReceived).not.toContain(bia.session?.token)
    expect(everythingReceived).not.toContain('token')
  })

  it('are revealed to everyone, with results, only after the facilitator reveals', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const bia = await server.connectClient()
    await ana.createRoom('Ana')
    await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')
    await ana.vote('13')
    await bia.vote('5')

    expect(await bia.reveal()).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(bia.latest.phase).toBe('voting')

    expect(await ana.reveal()).toEqual({ ok: true })
    for (const client of [ana, bia]) {
      await vi.waitFor(() => expect(client.latest.phase).toBe('revealed'))
      const view = client.latest
      if (!hasPhase(view, PHASE.revealed)) throw new Error('expected a revealed view')
      expect(view.votes).toEqual({ [ana.id]: '13', [bia.id]: '5' })
      expect(view.results.average).toBe(9)
      expect(view.results.consensus).toBe(false)
    }

    expect(await bia.vote('8')).toEqual({ ok: false, error: 'INVALID_PHASE' })
  })

  it('are cleared by a reset, which only the facilitator can do', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const bia = await server.connectClient()
    await ana.createRoom('Ana')
    await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')
    await bia.vote('5')
    await ana.reveal()

    expect(await bia.reset()).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(await ana.reset()).toEqual({ ok: true })

    await vi.waitFor(() => expect(bia.latest.phase).toBe('voting'))
    expect(bia.latest.round).toBe(2)
    expect(bia.latest.viewerVote).toBeNull()
    expect('votes' in bia.latest).toBe(false)
    expect(bia.latest.participants.every(({ hasVoted }) => !hasVoted)).toBe(true)
  })
})

describe('reconnection', () => {
  it('restores identity and vote with the token, and shows connection status to others', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const bia = await server.connectClient()
    await ana.createRoom('Ana')
    const roomId = ana.session?.roomId ?? ''
    await bia.joinRoom(roomId, 'Bia')
    await bia.vote('8')
    const token = bia.session?.token

    bia.disconnect()
    await vi.waitFor(() => {
      expect(ana.latest.participants.find(({ id }) => id === bia.id)?.connected).toBe(false)
    })

    const returning = await server.connectClient()
    const result = await returning.joinRoom(roomId, 'Bia again', token)
    expect(result.ok).toBe(true)
    expect(returning.id).toBe(bia.id)
    await vi.waitFor(() => expect(returning.states.length).toBeGreaterThan(0))
    expect(returning.latest.viewerVote).toBe('8')
    expect(ids(returning.latest)).toEqual([ana.id, bia.id])
    await vi.waitFor(() => {
      expect(ana.latest.participants.find(({ id }) => id === bia.id)?.connected).toBe(true)
    })
  })
})

describe('validation and errors', () => {
  it('answers with the PRD error codes', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const stranger = await server.connectClient()

    expect(await stranger.joinRoom('missing', 'Zed')).toEqual({
      ok: false,
      error: 'ROOM_NOT_FOUND',
    })
    expect(await stranger.createRoom('   ')).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(await stranger.vote('5')).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(await stranger.reveal()).toEqual({ ok: false, error: 'FORBIDDEN' })

    await ana.createRoom('Ana', 'tshirt')
    expect(await ana.vote('5')).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(await ana.vote('XL')).toEqual({ ok: true })
    expect(await ana.createRoom('Again')).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('creates only one room when the same socket asks twice at once', async () => {
    const store = new InMemoryRoomStore()
    const server = await startServer({ store })
    const client = await server.connectClient()

    const [first, second] = await Promise.all([
      client.socket.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci' }),
      client.socket.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci' }),
    ])

    expect([first.ok, second.ok].sort()).toEqual([false, true])
    expect(await store.list()).toHaveLength(1)
  })

  it('does not leave a connected ghost when the socket drops during its join', async () => {
    let releaseJoin: () => void = () => undefined
    let joinReachedStore: () => void = () => undefined
    const joinIsPending = new Promise<void>((resolve) => {
      joinReachedStore = resolve
    })

    class SlowJoinStore extends InMemoryRoomStore {
      armed = false

      override async get(id: string) {
        if (this.armed) {
          this.armed = false
          joinReachedStore()
          await new Promise<void>((resolve) => {
            releaseJoin = resolve
          })
        }
        return super.get(id)
      }
    }

    const store = new SlowJoinStore()
    const server = await startServer({ store })
    const ana = await server.connectClient()
    await ana.createRoom('Ana')
    const roomId = ana.session?.roomId ?? ''

    const flaky = await server.connectClient()
    store.armed = true
    // The client rejects its own pending ack when it disconnects; that rejection is expected here.
    flaky.socket.emitWithAck('room:join', { roomId, name: 'Flaky' }).catch(() => undefined)
    await joinIsPending
    flaky.disconnect()
    await vi.waitFor(() => expect(server.io.sockets.sockets.size).toBe(1))
    releaseJoin()

    await vi.waitFor(async () => {
      const room = await store.get(roomId)
      const names = Object.values(room?.participants ?? {}).map(({ name }) => name)
      expect(names).toContain('Flaky')
      const connected = Object.values(room?.participants ?? {}).filter(({ connected }) => connected)
      expect(connected.map(({ name }) => name)).toEqual(['Ana'])
    })
  })

  it('numbers repeated names', async () => {
    const server = await startServer()
    const first = await server.connectClient()
    const second = await server.connectClient()
    await first.createRoom('Ana')
    await second.joinRoom(first.session?.roomId ?? '', 'Ana')

    await vi.waitFor(() => expect(second.states.length).toBeGreaterThan(0))
    expect(second.latest.participants.map(({ name }) => name)).toEqual(['Ana', 'Ana 2'])
  })
})

describe('time-driven rules', () => {
  it('hands the room to the longest-connected participant after 60 s without the facilitator', async () => {
    let clock = 0
    const server = await startServer({ now: () => clock })
    const ana = await server.connectClient()
    const bia = await server.connectClient()
    await ana.createRoom('Ana')
    clock = 1_000
    await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')

    clock = 2_000
    ana.disconnect()
    await vi.waitFor(() => {
      expect(bia.latest.participants.find(({ id }) => id === ana.id)?.connected).toBe(false)
    })

    clock = 2_000 + 59_999
    await server.runMaintenance()
    expect(bia.latest.facilitatorId).toBe(ana.id)

    clock = 2_000 + 60_000
    await server.runMaintenance()
    await vi.waitFor(() => expect(bia.latest.facilitatorId).toBe(bia.id))
  })

  it('removes a room that stayed empty for 2 hours', async () => {
    let clock = 0
    const store = new InMemoryRoomStore()
    const server = await startServer({ now: () => clock, store })
    const ana = await server.connectClient()
    await ana.createRoom('Ana')
    const roomId = ana.session?.roomId ?? ''

    clock = 5_000
    ana.disconnect()
    await vi.waitFor(async () => expect((await store.get(roomId))?.emptySince).toBe(5_000))

    clock = 5_000 + 2 * 60 * 60 * 1000 - 1
    await server.runMaintenance()
    expect(await store.get(roomId)).not.toBeNull()

    clock = 5_000 + 2 * 60 * 60 * 1000
    await server.runMaintenance()
    expect(await store.get(roomId)).toBeNull()

    const late = await server.connectClient()
    expect(await late.joinRoom(roomId, 'Late')).toEqual({ ok: false, error: 'ROOM_NOT_FOUND' })
  })
})

describe('the reveal countdown', () => {
  it('keeps every vote on the server until the countdown ends', async () => {
    const { connectClient } = await startServer({ revealHoldMs: 400 })
    const ana = await connectClient()
    await ana.createRoom('Ana')
    const bia = await connectClient()
    await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')
    await ana.vote('13')
    await bia.vote('5')

    await ana.reveal()
    await vi.waitFor(() => expect(bia.latest.phase).toBe(PHASE.revealing))
    expect('votes' in bia.latest).toBe(false)
    expect(JSON.stringify(bia.latest)).not.toContain('"p1":')

    await vi.waitFor(() => expect(bia.latest.phase).toBe(PHASE.revealed), { timeout: 2000 })
    if (!hasPhase(bia.latest, PHASE.revealed)) throw new Error('expected a revealed view')
    expect(Object.values(bia.latest.votes).sort()).toEqual(['13', '5'])
  })

  it('refuses a vote while the countdown runs', async () => {
    const { connectClient } = await startServer({ revealHoldMs: 400 })
    const ana = await connectClient()
    await ana.createRoom('Ana')
    await ana.vote('13')
    await ana.reveal()
    expect(await ana.vote('5')).toEqual({ ok: false, error: 'INVALID_PHASE' })
  })
})

describe('the reveal release', () => {
  it('waits for the server clock instead of releasing early', async () => {
    let time = 1_000_000
    const { connectClient, runMaintenance } = await startServer({
      revealHoldMs: 150,
      now: () => time,
    })
    const ana = await connectClient()
    await ana.createRoom('Ana')
    await ana.vote('13')
    await ana.reveal()
    await vi.waitFor(() => expect(ana.latest.phase).toBe(PHASE.revealing))

    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(ana.latest.phase).toBe(PHASE.revealing)

    time += 150
    await vi.waitFor(() => expect(ana.latest.phase).toBe(PHASE.revealed), { timeout: 2000 })
    void runMaintenance
  })

  it('releases through maintenance when the wake-up was lost', async () => {
    let time = 1_000_000
    const { connectClient, runMaintenance } = await startServer({
      revealHoldMs: 60_000,
      now: () => time,
    })
    const ana = await connectClient()
    await ana.createRoom('Ana')
    await ana.vote('13')
    await ana.reveal()
    await vi.waitFor(() => expect(ana.latest.phase).toBe(PHASE.revealing))

    time += 60_000
    await runMaintenance()
    await vi.waitFor(() => expect(ana.latest.phase).toBe(PHASE.revealed))
  })

  it('keeps the wake-up when maintenance changes the room during the countdown', async () => {
    let time = 1_000_000
    const { connectClient, runMaintenance } = await startServer({
      revealHoldMs: 300,
      now: () => time,
    })
    const ana = await connectClient()
    await ana.createRoom('Ana')
    const bia = await connectClient()
    await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')
    bia.disconnect()
    await vi.waitFor(() =>
      expect(ana.latest.participants.some(({ connected }) => !connected)).toBe(true),
    )

    time += ABSENT_PARTICIPANT_TTL_MS
    await ana.vote('13')
    await ana.reveal()
    await runMaintenance()
    await vi.waitFor(() => expect(ana.latest.participants).toHaveLength(1))
    expect(ana.latest.phase).toBe(PHASE.revealing)

    time += 300
    await vi.waitFor(() => expect(ana.latest.phase).toBe(PHASE.revealed), { timeout: 2000 })
  })
})
