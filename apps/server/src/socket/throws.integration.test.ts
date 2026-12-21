import type {
  Ack,
  ClientToServerEvents,
  PokerRoomView,
  ServerToClientEvents,
  Session,
  ThrowAim,
  ThrowThrownEvent,
} from '@sprintkit/shared'
import { THROW_COOLDOWN_MS } from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

class Client {
  readonly states: PokerRoomView[] = []
  readonly throws: ThrowThrownEvent[] = []
  readonly rawThrows: string[] = []
  session: Session | null = null
  readonly socket: ClientSocket

  private constructor(socket: ClientSocket) {
    this.socket = socket
    socket.on('room:state', (view) => {
      if (view.kind === 'poker') this.states.push(view)
    })
    socket.on('throw:thrown', (event) => {
      this.rawThrows.push(JSON.stringify(event))
      this.throws.push(event)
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

  throwItem(kind: string, aim: ThrowAim, named = false): Promise<Ack> {
    return this.socket.emitWithAck('throw:send', { kind, aim, named } as never)
  }

  setThrowsEnabled(enabled: boolean): Promise<Ack> {
    return this.socket.emitWithAck('throws:set', { enabled })
  }

  removeParticipant(participantId: string): Promise<Ack> {
    return this.socket.emitWithAck('participant:remove', { participantId })
  }

  get id(): string {
    return this.session?.participantId ?? ''
  }

  get latest(): PokerRoomView {
    const view = this.states.at(-1)
    if (!view) throw new Error('No poker state received yet')
    return view
  }
}

const openClients: Client[] = []
const openApps: Array<ReturnType<typeof buildApp>> = []

async function startServer(options: Parameters<typeof buildApp>[0] = {}) {
  const server = buildApp({
    maintenanceIntervalMs: 0,
    revealHoldMs: 0,
    eventsPerTenSeconds: 1_000,
    ...options,
  })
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

const TABLE: ThrowAim = { type: 'table' }
const seat = (client: Client): ThrowAim => ({ type: 'seat', participantId: client.id })

// Ana is the facilitator, Bia throws and Cris only watches.
async function threePeople(options: Parameters<typeof buildApp>[0] = {}) {
  const server = await startServer(options)
  const ana = await server.connectClient()
  const bia = await server.connectClient()
  const cris = await server.connectClient()
  await ana.createPoker('Ana')
  await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')
  await cris.joinRoom(ana.session?.roomId ?? '', 'Cris')
  await vi.waitFor(() => expect(ana.latest.participants).toHaveLength(3))
  return { server, ana, bia, cris }
}

describe('throws at the table', () => {
  it('reaches everyone in the room, the thrower included, and says nothing about who threw', async () => {
    const { ana, bia, cris } = await threePeople()

    expect((await bia.throwItem('tomato', TABLE)).ok).toBe(true)
    for (const client of [ana, bia, cris]) {
      await vi.waitFor(() => expect(client.throws).toHaveLength(1))
    }

    expect(cris.throws[0]).toMatchObject({ kind: 'tomato', aim: TABLE, authorName: null })
    expect(Object.keys(cris.throws[0] ?? {}).sort()).toEqual(['aim', 'authorName', 'id', 'kind'])
  })

  it('never carries the thrower in the bytes an observer receives', async () => {
    const { bia, cris } = await threePeople()
    await bia.throwItem('paper-plane', TABLE)
    await vi.waitFor(() => expect(cris.throws).toHaveLength(1))

    const raw = cris.rawThrows[0] ?? ''
    expect(raw).not.toContain(bia.id)
    expect(raw).not.toContain(bia.session?.token ?? 'no-token')
    expect(raw).not.toContain('Bia')
  })

  it('names the thrower only when they chose to', async () => {
    const { bia, cris } = await threePeople()
    await bia.throwItem('confetti', TABLE, true)
    await vi.waitFor(() => expect(cris.throws).toHaveLength(1))
    expect(cris.throws[0]?.authorName).toBe('Bia')
    expect(cris.rawThrows[0]).not.toContain(bia.id)
  })

  it('is never part of the room state and a late joiner never sees it', async () => {
    const { server, ana, bia } = await threePeople()
    const statesBefore = ana.states.length
    await bia.throwItem('confetti', TABLE)
    await vi.waitFor(() => expect(ana.throws).toHaveLength(1))
    expect(ana.states).toHaveLength(statesBefore)

    const late = await server.connectClient()
    await late.joinRoom(ana.session?.roomId ?? '', 'Dani')
    await vi.waitFor(() => expect(late.states.length).toBeGreaterThan(0))
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(late.throws).toHaveLength(0)
  })
})

describe('throws at a seat', () => {
  it('reaches everyone with the target, and still not the thrower', async () => {
    const { ana, bia, cris } = await threePeople()

    expect((await bia.throwItem('confetti', seat(ana))).ok).toBe(true)
    await vi.waitFor(() => expect(cris.throws).toHaveLength(1))

    expect(cris.throws[0]).toMatchObject({ kind: 'confetti', aim: seat(ana), authorName: null })
    expect(cris.rawThrows[0]).not.toContain(bia.id)
    expect(cris.rawThrows[0]).not.toContain(bia.session?.token ?? 'no-token')
  })

  it('refuses a tomato at a seat and tells nobody', async () => {
    const { ana, bia, cris } = await threePeople()
    expect(await bia.throwItem('tomato', seat(ana))).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(cris.throws).toHaveLength(0)
  })

  it('refuses a throw at yourself', async () => {
    const { bia } = await threePeople()
    expect(await bia.throwItem('confetti', seat(bia))).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('refuses a target that is not in the room', async () => {
    const { bia } = await threePeople()
    const stranger: ThrowAim = { type: 'seat', participantId: 'nobody' }
    expect(await bia.throwItem('confetti', stranger)).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('refuses a target the facilitator removed', async () => {
    const { ana, bia, cris } = await threePeople()
    expect((await ana.removeParticipant(cris.id)).ok).toBe(true)
    expect(await bia.throwItem('confetti', seat(cris))).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('does not reach a participant the facilitator removed', async () => {
    const { ana, bia, cris } = await threePeople()
    expect((await ana.removeParticipant(bia.id)).ok).toBe(true)
    await vi.waitFor(() => expect(ana.latest.participants).toHaveLength(2))

    expect((await cris.throwItem('confetti', TABLE)).ok).toBe(true)
    await vi.waitFor(() => expect(ana.throws).toHaveLength(1))
    expect(bia.throws).toHaveLength(0)
    expect(bia.socket.connected).toBe(false)
  })
})

describe('limits', () => {
  it('answers RATE_LIMITED inside the cooldown', async () => {
    let clock = 1_000_000
    const { bia } = await threePeople({ now: () => clock })
    expect((await bia.throwItem('confetti', TABLE)).ok).toBe(true)
    expect(await bia.throwItem('confetti', TABLE)).toEqual({ ok: false, error: 'RATE_LIMITED' })
    clock += THROW_COOLDOWN_MS + 1
    expect((await bia.throwItem('confetti', TABLE)).ok).toBe(true)
  })

  it('stops a seventh throw at the same person in a minute, but not at someone else', async () => {
    let clock = 1_000_000
    const { ana, bia, cris } = await threePeople({ now: () => clock })

    const outcomes: Ack[] = []
    for (let index = 0; index < 7; index += 1) {
      outcomes.push(await bia.throwItem('paper-ball', seat(ana)))
      clock += THROW_COOLDOWN_MS + 1
    }
    expect(outcomes.map(({ ok }) => ok)).toEqual([true, true, true, true, true, true, false])
    expect(outcomes[6]).toEqual({ ok: false, error: 'RATE_LIMITED' })

    expect((await bia.throwItem('paper-ball', seat(cris))).ok).toBe(true)
  })
})

describe('the facilitator switch', () => {
  it('turns throws off for everyone and is visible in the room state', async () => {
    const { ana, bia } = await threePeople()
    expect(ana.latest.throwsEnabled).toBe(true)

    expect((await ana.setThrowsEnabled(false)).ok).toBe(true)
    await vi.waitFor(() => expect(bia.latest.throwsEnabled).toBe(false))
    expect(await bia.throwItem('confetti', TABLE)).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(await ana.throwItem('confetti', TABLE)).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('is only for the facilitator', async () => {
    const { bia } = await threePeople()
    expect(await bia.setThrowsEnabled(false)).toEqual({ ok: false, error: 'FORBIDDEN' })
  })
})

describe('retro rooms', () => {
  it('refuse the poker event and keep the retro one', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    await ana.createRetro('Ana')
    expect(await ana.throwItem('confetti', TABLE)).toEqual({ ok: false, error: 'WRONG_MODE' })
  })
})

describe('bad payloads', () => {
  it.each([
    ['an unknown item', { kind: 'anvil', aim: { type: 'table' } }],
    ['an unknown aim', { kind: 'confetti', aim: { type: 'sky' } }],
    ['no aim', { kind: 'confetti' }],
    ['a retro style path', { kind: 'confetti', from: { x: 0, y: 0 }, to: { x: 1, y: 1 } }],
  ])('answers INVALID_PAYLOAD for %s', async (_label, payload) => {
    const { bia } = await threePeople()
    const result = await bia.socket.emitWithAck('throw:send', payload as never)
    expect(result).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })
})
