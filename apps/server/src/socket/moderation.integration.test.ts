import type {
  Ack,
  ClientToServerEvents,
  PokerRoomView,
  ServerToClientEvents,
  Session,
} from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

class Client {
  readonly states: PokerRoomView[] = []
  removed = false
  session: Session | null = null
  readonly socket: ClientSocket

  private constructor(socket: ClientSocket) {
    this.socket = socket
    socket.on('room:state', (view) => {
      if (view.kind === 'poker') this.states.push(view)
    })
    socket.on('room:removed', () => {
      this.removed = true
    })
  }

  static async connect(url: string): Promise<Client> {
    const socket: ClientSocket = connect(url, { transports: ['websocket'], forceNew: true })
    const client = new Client(socket)
    await new Promise<void>((resolve) => socket.once('connect', () => resolve()))
    return client
  }

  async createRoom(name: string) {
    const result = await this.socket.emitWithAck('room:create', { name, deck: 'fibonacci' })
    if (result.ok) this.session = result.data
    return result
  }

  async joinRoom(roomId: string, name: string, token?: string) {
    const result = await this.socket.emitWithAck('room:join', { roomId, name, token })
    if (result.ok) this.session = result.data
    return result
  }

  remove(participantId: string): Promise<Ack> {
    return this.socket.emitWithAck('participant:remove', { participantId })
  }

  lock(locked: boolean): Promise<Ack> {
    return this.socket.emitWithAck('room:lock', { locked })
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
}

const openClients: Client[] = []
const openApps: Array<ReturnType<typeof buildApp>> = []

async function startServer() {
  const server = buildApp({ maintenanceIntervalMs: 0, revealHoldMs: 0 })
  openApps.push(server)
  await server.app.listen({ port: 0, host: '127.0.0.1' })
  const address = server.app.server.address()
  if (!address || typeof address === 'string') throw new Error('Server has no TCP address')
  const url = `http://127.0.0.1:${address.port}`
  return {
    async connectClient() {
      const client = await Client.connect(url)
      openClients.push(client)
      return client
    },
  }
}

afterEach(async () => {
  for (const client of openClients.splice(0)) client.socket.disconnect()
  for (const server of openApps.splice(0)) await server.app.close()
})

describe('removing a participant', () => {
  it('closes their connection, drops them from the room and refuses their token', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const bia = await server.connectClient()
    const caio = await server.connectClient()

    await ana.createRoom('Ana')
    const roomId = ana.session?.roomId ?? ''
    await bia.joinRoom(roomId, 'Bia')
    await caio.joinRoom(roomId, 'Caio')

    expect(await ana.remove(bia.id)).toEqual({ ok: true })

    await vi.waitFor(() => {
      expect(bia.removed).toBe(true)
      expect(bia.socket.connected).toBe(false)
      expect(caio.latest.participants.map(({ id }) => id)).not.toContain(bia.id)
    })

    const returning = await server.connectClient()
    expect(await returning.joinRoom(roomId, 'Bia', bia.session?.token)).toEqual({
      ok: false,
      error: 'BANNED',
    })
  })

  it('is refused for a participant who is not the facilitator', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const bia = await server.connectClient()

    await ana.createRoom('Ana')
    await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')

    expect(await bia.remove(ana.id)).toEqual({ ok: false, error: 'FORBIDDEN' })
  })
})

describe('locking the room', () => {
  it('refuses newcomers but lets people who are in reconnect with their token', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const bia = await server.connectClient()

    await ana.createRoom('Ana')
    const roomId = ana.session?.roomId ?? ''
    await bia.joinRoom(roomId, 'Bia')

    expect(await ana.lock(true)).toEqual({ ok: true })
    await vi.waitFor(() => expect(bia.latest.locked).toBe(true))

    const stranger = await server.connectClient()
    expect(await stranger.joinRoom(roomId, 'Dani')).toEqual({ ok: false, error: 'ROOM_LOCKED' })

    bia.socket.disconnect()
    const biaAgain = await server.connectClient()
    expect((await biaAgain.joinRoom(roomId, 'Bia', bia.session?.token)).ok).toBe(true)

    expect(await ana.lock(false)).toEqual({ ok: true })
    expect((await stranger.joinRoom(roomId, 'Dani')).ok).toBe(true)
  })
})
