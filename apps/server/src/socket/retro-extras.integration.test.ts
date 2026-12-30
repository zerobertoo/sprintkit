import type {
  Ack,
  ClientToServerEvents,
  RetroRoomView,
  RetroThrownEvent,
  ServerToClientEvents,
  Session,
} from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

const PATH = { from: { x: 0.1, y: 0.1 }, to: { x: 0.9, y: 0.7 } }

class Client {
  readonly states: RetroRoomView[] = []
  readonly rawStates: string[] = []
  readonly thrown: RetroThrownEvent[] = []
  readonly rawThrown: string[] = []
  session: Session | null = null
  readonly socket: ClientSocket

  private constructor(socket: ClientSocket) {
    this.socket = socket
    socket.on('room:state', (view) => {
      this.rawStates.push(JSON.stringify(view))
      if (view.kind === 'retro') this.states.push(view)
    })
    socket.on('retro:thrown', (event) => {
      this.rawThrown.push(JSON.stringify(event))
      this.thrown.push(event)
    })
  }

  static async connect(url: string): Promise<Client> {
    const socket: ClientSocket = connect(url, { transports: ['websocket'], forceNew: true })
    const client = new Client(socket)
    await new Promise<void>((resolve) => socket.once('connect', () => resolve()))
    return client
  }

  async createRetro(name: string) {
    const result = await this.socket.emitWithAck('room:create', { name, kind: 'retro' })
    if (result.ok) this.session = result.data
    return result
  }

  async joinRoom(roomId: string, name: string, token?: string) {
    const result = await this.socket.emitWithAck('room:join', { roomId, name, token })
    if (result.ok) this.session = result.data
    return result
  }

  addCard(text: string): Promise<Ack> {
    const column = this.latest.columns[0]?.id ?? ''
    return this.socket.emitWithAck('retro:card:add', { column, text, anonymous: true })
  }

  sticker(cardId: string, kind: 'agree' | 'love', on = true): Promise<Ack> {
    return this.socket.emitWithAck('retro:sticker:set', { cardId, kind, on })
  }

  throwObject(overrides: Record<string, unknown> = {}): Promise<Ack> {
    return this.socket.emitWithAck('retro:throw', {
      kind: 'tomato',
      ...PATH,
      ...overrides,
    } as never)
  }

  setThrowsEnabled(enabled: boolean): Promise<Ack> {
    return this.socket.emitWithAck('retro:throws:set', { enabled })
  }

  get latest(): RetroRoomView {
    const view = this.states.at(-1)
    if (!view) throw new Error('No retro state received yet')
    return view
  }
}

const openClients: Client[] = []
const openApps: Array<ReturnType<typeof buildApp>> = []

async function startServer(options: Parameters<typeof buildApp>[0] = {}) {
  const server = buildApp({ maintenanceIntervalMs: 0, revealHoldMs: 0, ...options })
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

async function peopleInARetro(options: Parameters<typeof buildApp>[0] = {}, extra = 0) {
  const server = await startServer(options)
  const ana = await server.connectClient()
  const bia = await server.connectClient()
  await ana.createRetro('Ana')
  await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')
  const others: Client[] = []
  for (let index = 0; index < extra; index += 1) {
    const other = await server.connectClient()
    await other.joinRoom(ana.session?.roomId ?? '', `Other${index}`)
    others.push(other)
  }
  return { server, ana, bia, others }
}

describe('stickers over the wire', () => {
  it('shows a sticker as a count to everyone, without who pasted it', async () => {
    const { ana, bia } = await peopleInARetro()
    await ana.addCard('A card')
    await vi.waitFor(() => expect(bia.latest.cards).toHaveLength(1))
    const cardId = bia.latest.cards[0]?.id ?? ''

    expect((await bia.sticker(cardId, 'agree')).ok).toBe(true)
    await vi.waitFor(() => expect(ana.latest.cards[0]?.stickers).toHaveLength(1))

    expect(ana.latest.cards[0]?.stickers).toEqual([{ kind: 'agree', count: 1, mine: false }])
    expect(bia.latest.cards[0]?.stickers).toEqual([{ kind: 'agree', count: 1, mine: true }])

    // Bia's name and id are public in the participant list, so only the stickers are checked for them.
    const everythingAnaReceived = ana.rawStates.join('')
    expect(everythingAnaReceived).not.toContain(bia.session?.token ?? 'no-token')
    expect(everythingAnaReceived).not.toContain('authorId')
    const stickerPayload = JSON.stringify(ana.latest.cards.map((card) => card.stickers))
    expect(stickerPayload).not.toContain('Bia')
    expect(stickerPayload).not.toContain(bia.session?.participantId ?? 'no-id')
  })

  it('keeps the count the same for others when the person who pasted is removed', async () => {
    const { ana, bia, others } = await peopleInARetro({}, 1)
    await ana.addCard('A card')
    await vi.waitFor(() => expect(bia.latest.cards).toHaveLength(1))
    const cardId = bia.latest.cards[0]?.id ?? ''
    await bia.sticker(cardId, 'agree')
    await vi.waitFor(() => expect(others[0]?.latest.cards[0]?.stickers).toHaveLength(1))

    await ana.socket.emitWithAck('participant:remove', {
      participantId: bia.session?.participantId ?? '',
    })
    await vi.waitFor(() => expect(others[0]?.latest.participants).toHaveLength(2))
    expect(others[0]?.latest.cards[0]?.stickers).toEqual([{ kind: 'agree', count: 1, mine: false }])
  })

  it('still works while throws are switched off', async () => {
    const { ana, bia } = await peopleInARetro()
    await ana.addCard('A card')
    await vi.waitFor(() => expect(bia.latest.cards).toHaveLength(1))
    expect((await ana.setThrowsEnabled(false)).ok).toBe(true)
    expect((await bia.sticker(bia.latest.cards[0]?.id ?? '', 'love')).ok).toBe(true)
  })
})

describe('thrown objects', () => {
  it('reaches everyone, anonymous by default, with exactly the public fields', async () => {
    const { ana, bia } = await peopleInARetro()

    expect((await bia.throwObject()).ok).toBe(true)
    await vi.waitFor(() => expect(ana.thrown).toHaveLength(1))
    await vi.waitFor(() => expect(bia.thrown).toHaveLength(1))

    const event = ana.thrown[0]
    expect(event).toMatchObject({ kind: 'tomato', ...PATH, authorName: null })
    expect(Object.keys(event ?? {}).sort()).toEqual(['authorName', 'from', 'id', 'kind', 'to'])

    const raw = ana.rawThrown[0] ?? ''
    // the random id can spell the name by chance
    expect(raw.replace(event?.id ?? '', '')).not.toContain('Bia')
    expect(raw).not.toContain(bia.session?.participantId ?? 'no-id')
    expect(raw).not.toContain(bia.session?.token ?? 'no-token')
  })

  it('carries the name only when the thrower asked, filled in by the server', async () => {
    const { ana, bia } = await peopleInARetro()
    expect((await bia.throwObject({ named: true })).ok).toBe(true)
    await vi.waitFor(() => expect(ana.thrown).toHaveLength(1))
    expect(ana.thrown[0]?.authorName).toBe('Bia')
  })

  it('never puts a throw in the room state', async () => {
    const { ana, bia } = await peopleInARetro()
    const statesBefore = ana.rawStates.length
    await bia.throwObject({ named: true })
    await vi.waitFor(() => expect(ana.thrown).toHaveLength(1))
    expect(ana.rawStates).toHaveLength(statesBefore)
    expect(ana.rawStates.join('')).not.toContain('tomato')
  })

  it('is not replayed to someone who joins later or reconnects', async () => {
    const { server, ana, bia } = await peopleInARetro()
    await bia.throwObject()
    await vi.waitFor(() => expect(ana.thrown).toHaveLength(1))

    const late = await server.connectClient()
    await late.joinRoom(ana.session?.roomId ?? '', 'Caio')
    await vi.waitFor(() => expect(late.states.length).toBeGreaterThan(0))
    expect(late.thrown).toEqual([])
  })

  it.each([
    ['identical points', { to: PATH.from }],
    ['out of range', { from: { x: 2, y: 0.5 } }],
    ['not finite', { to: { x: Number.NaN, y: 0.5 } }],
    ['unknown kind', { kind: 'anvil' }],
  ])('refuses a bad path (%s) and emits nothing', async (_label, overrides) => {
    const { ana, bia } = await peopleInARetro()
    expect(await bia.throwObject(overrides)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(ana.thrown).toEqual([])
    expect(bia.thrown).toEqual([])
  })

  it('limits one person to one throw per cooldown', async () => {
    const { bia } = await peopleInARetro()
    expect((await bia.throwObject()).ok).toBe(true)
    expect(await bia.throwObject()).toEqual({ ok: false, error: 'RATE_LIMITED' })
  })

  it('does not refill the budget when the person reconnects with their token', async () => {
    const { server, ana, bia } = await peopleInARetro()
    expect((await bia.throwObject()).ok).toBe(true)
    const { participantId, token } = bia.session as Session
    expect(participantId).toBeTruthy()

    bia.socket.disconnect()
    const returning = await server.connectClient()
    expect((await returning.joinRoom(ana.session?.roomId ?? '', 'Bia', token)).ok).toBe(true)
    expect(await returning.throwObject()).toEqual({ ok: false, error: 'RATE_LIMITED' })
  })

  it('limits the whole room even across different people', async () => {
    const { ana, bia, others } = await peopleInARetro({ roomThrowsPerMinute: 2 }, 1)
    expect((await ana.throwObject()).ok).toBe(true)
    expect((await bia.throwObject()).ok).toBe(true)
    expect(await others[0]?.throwObject()).toEqual({ ok: false, error: 'RATE_LIMITED' })
  })

  it('cannot be made to carry a forged name or a target', async () => {
    const { ana, bia } = await peopleInARetro()
    expect(
      (await bia.throwObject({ named: false, authorName: 'Ana', target: 'some-card' })).ok,
    ).toBe(true)
    await vi.waitFor(() => expect(ana.thrown).toHaveLength(1))
    expect(ana.thrown[0]?.authorName).toBeNull()
    expect(ana.rawThrown[0]).not.toContain('target')
    expect(ana.rawThrown[0]).not.toContain('some-card')
  })

  it('is refused in a poker room', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const created = await ana.socket.emitWithAck('room:create', { name: 'Ana', deck: 'fibonacci' })
    expect(created.ok).toBe(true)
    expect(await ana.throwObject()).toEqual({ ok: false, error: 'WRONG_MODE' })
  })

  it('is not accepted from someone the facilitator removed', async () => {
    const { ana, bia } = await peopleInARetro()
    const biaId = bia.session?.participantId ?? ''
    await ana.socket.emitWithAck('participant:remove', { participantId: biaId })
    await vi.waitFor(() => expect(bia.socket.connected).toBe(false))
    expect(ana.thrown).toEqual([])
  })

  it('lets the facilitator switch throws off for the room', async () => {
    const { ana, bia } = await peopleInARetro()
    expect(await bia.setThrowsEnabled(false)).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect((await ana.setThrowsEnabled(false)).ok).toBe(true)
    await vi.waitFor(() => expect(bia.latest.throwsEnabled).toBe(false))

    expect(await bia.throwObject()).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(ana.thrown).toEqual([])

    expect((await ana.setThrowsEnabled(true)).ok).toBe(true)
    await vi.waitFor(() => expect(bia.latest.throwsEnabled).toBe(true))
    expect((await bia.throwObject()).ok).toBe(true)
  })
})
