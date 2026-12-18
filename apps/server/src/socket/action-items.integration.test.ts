import type {
  ClientToServerEvents,
  RetroRoomView,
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

  get retro(): RetroRoomView | null {
    const view = this.states.at(-1)
    return view?.kind === 'retro' ? view : null
  }
}

const openClients: Client[] = []
const openApps: Array<ReturnType<typeof buildApp>> = []

async function retroWithTwoPeople() {
  const server = buildApp({ maintenanceIntervalMs: 0, revealHoldMs: 0 })
  openApps.push(server)
  await server.app.listen({ port: 0, host: '127.0.0.1' })
  const address = server.app.server.address()
  if (!address || typeof address === 'string') throw new Error('Server has no TCP address')
  const url = `http://127.0.0.1:${address.port}`
  const ana = await Client.connect(url)
  const bia = await Client.connect(url)
  openClients.push(ana, bia)
  const created = await ana.socket.emitWithAck('room:create', { name: 'Ana', kind: 'retro' })
  if (created.ok) ana.session = created.data
  const joined = await bia.socket.emitWithAck('room:join', {
    roomId: ana.session?.roomId ?? '',
    name: 'Bia',
  })
  if (joined.ok) bia.session = joined.data
  return { ana, bia }
}

afterEach(async () => {
  for (const client of openClients.splice(0)) client.socket.disconnect()
  for (const server of openApps.splice(0)) await server.app.close()
})

describe('action items on the retro board', () => {
  it('adds, updates and deletes an item for everyone, with a server generated id', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    const biaId = bia.session?.participantId ?? ''

    const added = await bia.socket.emitWithAck('retro:action:add', {
      problem: 'Slow CI',
      action: 'Cache deps',
      ownerId: biaId,
    })
    expect(added.ok).toBe(true)
    await vi.waitFor(() => expect(ana.retro?.actionItems).toHaveLength(1))
    const itemId = ana.retro?.actionItems[0]?.id ?? ''
    expect(ana.retro?.actionItems[0]).toMatchObject({ ownerId: biaId, done: false, mine: false })
    expect(bia.retro?.actionItems[0]?.mine).toBe(true)

    const updated = await ana.socket.emitWithAck('retro:action:update', {
      id: itemId,
      done: true,
      ownerId: null,
    })
    expect(updated.ok).toBe(true)
    await vi.waitFor(() =>
      expect(bia.retro?.actionItems[0]).toMatchObject({ done: true, ownerId: null }),
    )

    expect((await ana.socket.emitWithAck('retro:action:delete', { id: itemId })).ok).toBe(true)
    await vi.waitFor(() => expect(bia.retro?.actionItems).toHaveLength(0))
  })

  it('keeps a participant from deleting an item someone else created', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await ana.socket.emitWithAck('retro:action:add', {
      problem: 'Flaky tests',
      action: '',
      ownerId: null,
    })
    await vi.waitFor(() => expect(bia.retro?.actionItems).toHaveLength(1))
    const itemId = bia.retro?.actionItems[0]?.id ?? ''
    const refused = await bia.socket.emitWithAck('retro:action:delete', { id: itemId })
    expect(refused).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('rejects malformed payloads', async () => {
    const { ana } = await retroWithTwoPeople()
    const cases: Array<[keyof ClientToServerEvents, unknown]> = [
      ['retro:action:add', { problem: 'x', action: '', ownerId: null, id: 'forced' }],
      ['retro:action:add', { problem: 'x'.repeat(400), action: '', ownerId: null }],
      ['retro:action:add', { problem: 'x', action: '' }],
      ['retro:action:update', { id: 'a', done: 'yes' }],
      ['retro:action:delete', {}],
    ]
    for (const [event, payload] of cases) {
      const emit = ana.socket.emitWithAck as unknown as (
        name: string,
        data: unknown,
      ) => Promise<{ ok: boolean; error?: string }>
      expect(await emit.call(ana.socket, event, payload)).toEqual({
        ok: false,
        error: 'INVALID_PAYLOAD',
      })
    }
    expect(ana.retro?.actionItems).toHaveLength(0)
  })

  it('does not expose who created an item', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await bia.socket.emitWithAck('retro:action:add', { problem: 'x', action: 'y', ownerId: null })
    await vi.waitFor(() => expect(ana.retro?.actionItems).toHaveLength(1))
    expect(JSON.stringify(ana.states.at(-1))).not.toContain('creatorId')
  })
})
