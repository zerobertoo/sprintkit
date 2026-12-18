import type {
  Ack,
  CardNote,
  ClientToServerEvents,
  PokerRoomView,
  ServerToClientEvents,
  Session,
} from '@sprintkit/shared'
import { ERROR_CODE } from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

const NOTE: CardNote = { label: 'PROJ-12', url: 'https://example.com/PROJ-12' }

class Client {
  readonly states: PokerRoomView[] = []
  session: Session | null = null
  readonly socket: ClientSocket

  private constructor(socket: ClientSocket) {
    this.socket = socket
    socket.on('room:state', (view) => {
      if (view.kind === 'poker') this.states.push(view)
    })
  }

  static async connect(url: string): Promise<Client> {
    const socket: ClientSocket = connect(url, { transports: ['websocket'], forceNew: true })
    const client = new Client(socket)
    await new Promise<void>((resolve) => socket.once('connect', () => resolve()))
    return client
  }

  async createPoker(name: string) {
    const result = await this.socket.emitWithAck('room:create', { name, deck: 'fibonacci' })
    if (result.ok) this.session = result.data
    return result
  }

  async createRetro(name: string) {
    const result = await this.socket.emitWithAck('room:create', { name, kind: 'retro' })
    if (result.ok) this.session = result.data
    return result
  }

  async joinRoom(roomId: string, name: string) {
    const result = await this.socket.emitWithAck('room:join', { roomId, name })
    if (result.ok) this.session = result.data
    return result
  }

  setNote(note: unknown): Promise<Ack> {
    return this.socket.emitWithAck('card-note:set', { note } as never)
  }

  get latest(): PokerRoomView {
    const view = this.states.at(-1)
    if (!view) throw new Error('No poker state received yet')
    return view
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

async function peopleAtATable() {
  const server = await startServer()
  const ana = await server.connectClient()
  const bia = await server.connectClient()
  await ana.createPoker('Ana')
  await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')
  await vi.waitFor(() => expect(ana.latest.participants).toHaveLength(2))
  return { server, ana, bia }
}

describe('card note over the wire', () => {
  it('goes from the facilitator to everyone and can be cleared', async () => {
    const { ana, bia } = await peopleAtATable()

    expect((await ana.setNote(NOTE)).ok).toBe(true)
    await vi.waitFor(() => expect(bia.latest.cardNote).toEqual(NOTE))
    expect(ana.latest.cardNote).toEqual(NOTE)

    expect((await ana.setNote(null)).ok).toBe(true)
    await vi.waitFor(() => expect(bia.latest.cardNote).toBeNull())
  })

  it('is refused for a guest, and for a retro room', async () => {
    const { ana, bia, server } = await peopleAtATable()
    expect(await bia.setNote(NOTE)).toEqual({ ok: false, error: ERROR_CODE.forbidden })
    expect(ana.latest.cardNote).toBeNull()

    const host = await server.connectClient()
    await host.createRetro('Caio')
    expect(await host.setNote(NOTE)).toEqual({ ok: false, error: ERROR_CODE.wrongMode })
  })

  it('refuses unsafe, over-long and malformed notes', async () => {
    const { ana } = await peopleAtATable()
    const huge = `https://example.com/${'a'.repeat(2100)}`
    for (const note of [
      { label: 'x', url: 'javascript:alert(1)' },
      { label: 'x', url: huge },
      { label: 'x', url: 'https://user:pass@example.com' },
      { label: 'x' },
      'https://example.com',
    ]) {
      expect(await ana.setNote(note)).toEqual({ ok: false, error: ERROR_CODE.invalidPayload })
    }
    expect(ana.latest.cardNote).toBeNull()
  })

  it('survives a reset and is seen by someone who joins late', async () => {
    const { ana, server } = await peopleAtATable()
    await ana.setNote(NOTE)
    await ana.socket.emitWithAck('round:reveal')
    await ana.socket.emitWithAck('round:reset')
    await vi.waitFor(() => expect(ana.latest.round).toBe(2))
    expect(ana.latest.cardNote).toEqual(NOTE)

    const caio = await server.connectClient()
    await caio.joinRoom(ana.session?.roomId ?? '', 'Caio')
    await vi.waitFor(() => expect(caio.latest.cardNote).toEqual(NOTE))
  })
})
