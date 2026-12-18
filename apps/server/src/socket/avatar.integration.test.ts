import type {
  ClientToServerEvents,
  RoomView,
  ServerToClientEvents,
  Session,
} from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

class Client {
  readonly states: RoomView[] = []
  session: Session | null = null

  readonly socket: ClientSocket

  private constructor(socket: ClientSocket) {
    this.socket = socket
    socket.on('room:state', (view) => this.states.push(view))
  }

  static async connect(url: string): Promise<Client> {
    const socket: ClientSocket = connect(url, { transports: ['websocket'], forceNew: true })
    const client = new Client(socket)
    await new Promise<void>((resolve) => socket.once('connect', () => resolve()))
    return client
  }

  async create(name: string, kind: 'poker' | 'retro') {
    const result = await this.socket.emitWithAck(
      'room:create',
      kind === 'poker' ? { name, kind, deck: 'fibonacci' } : { name, kind },
    )
    if (result.ok) this.session = result.data
    return result
  }

  async join(roomId: string, name: string) {
    const result = await this.socket.emitWithAck('room:join', { roomId, name })
    if (result.ok) this.session = result.data
    return result
  }

  avatarOf(participantId: string): string | undefined {
    const view = this.states.at(-1)
    return view?.participants.find((participant) => participant.id === participantId)?.avatarSeed
  }
}

const openClients: Client[] = []
const openApps: Array<ReturnType<typeof buildApp>> = []

async function twoPeople(kind: 'poker' | 'retro') {
  const server = buildApp({ maintenanceIntervalMs: 0, revealHoldMs: 0 })
  openApps.push(server)
  await server.app.listen({ port: 0, host: '127.0.0.1' })
  const address = server.app.server.address()
  if (!address || typeof address === 'string') throw new Error('Server has no TCP address')
  const url = `http://127.0.0.1:${address.port}`
  const ana = await Client.connect(url)
  const bia = await Client.connect(url)
  openClients.push(ana, bia)
  await ana.create('Ana', kind)
  await bia.join(ana.session?.roomId ?? '', 'Bia')
  return { ana, bia }
}

afterEach(async () => {
  for (const client of openClients.splice(0)) client.socket.disconnect()
  for (const server of openApps.splice(0)) await server.app.close()
})

describe.each(['poker', 'retro'] as const)('avatar in a %s room', (kind) => {
  it('shows everyone the participant seeds from the start', async () => {
    const { ana, bia } = await twoPeople(kind)
    await vi.waitFor(() => expect(ana.avatarOf(bia.session?.participantId ?? '')).toBeTruthy())
    expect(ana.avatarOf(ana.session?.participantId ?? '')).toBe(ana.session?.participantId)
  })

  it('lets a participant ask for another face, and tells the whole room', async () => {
    const { ana, bia } = await twoPeople(kind)
    const biaId = bia.session?.participantId ?? ''
    await vi.waitFor(() => expect(ana.avatarOf(biaId)).toBe(biaId))

    expect((await bia.socket.emitWithAck('participant:avatar:regenerate')).ok).toBe(true)

    await vi.waitFor(() => expect(ana.avatarOf(biaId)).not.toBe(biaId))
    expect(bia.avatarOf(biaId)).toBe(ana.avatarOf(biaId))
    expect(ana.avatarOf(ana.session?.participantId ?? '')).toBe(ana.session?.participantId)
  })

  it('refuses a connection that has not entered a room', async () => {
    const server = buildApp({ maintenanceIntervalMs: 0, revealHoldMs: 0 })
    openApps.push(server)
    await server.app.listen({ port: 0, host: '127.0.0.1' })
    const address = server.app.server.address()
    if (!address || typeof address === 'string') throw new Error('Server has no TCP address')
    const loner = await Client.connect(`http://127.0.0.1:${address.port}`)
    openClients.push(loner)
    expect(await loner.socket.emitWithAck('participant:avatar:regenerate')).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })
})
