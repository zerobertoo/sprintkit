import type {
  Ack,
  ClientToServerEvents,
  PokerRoomView,
  ReactionSentEvent,
  ServerToClientEvents,
  Session,
  SignalKind,
} from '@sprintkit/shared'
import { REACTION_COOLDOWN_MS, SIGNAL_COOLDOWN_MS } from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

class Client {
  readonly states: PokerRoomView[] = []
  readonly reactions: ReactionSentEvent[] = []
  readonly rawReactions: string[] = []
  session: Session | null = null
  readonly socket: ClientSocket

  private constructor(socket: ClientSocket) {
    this.socket = socket
    socket.on('room:state', (view) => {
      if (view.kind === 'poker') this.states.push(view)
    })
    socket.on('reaction:sent', (event) => {
      this.rawReactions.push(JSON.stringify(event))
      this.reactions.push(event)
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

  async joinRoom(roomId: string, name: string, token?: string) {
    const result = await this.socket.emitWithAck('room:join', { roomId, name, token })
    if (result.ok) this.session = result.data
    return result
  }

  react(kind: string): Promise<Ack> {
    return this.socket.emitWithAck('reaction:send', { kind } as never)
  }

  signal(signal: SignalKind | null): Promise<Ack> {
    return this.socket.emitWithAck('signal:set', { signal })
  }

  setReactionsEnabled(enabled: boolean): Promise<Ack> {
    return this.socket.emitWithAck('reactions:set', { enabled })
  }

  get latest(): PokerRoomView {
    const view = this.states.at(-1)
    if (!view) throw new Error('No poker state received yet')
    return view
  }

  signalOf(participantId: string): SignalKind | null | undefined {
    return this.latest.participants.find(({ id }) => id === participantId)?.signal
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

async function peopleAtATable() {
  const server = await startServer()
  const ana = await server.connectClient()
  const bia = await server.connectClient()
  await ana.createPoker('Ana')
  await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')
  await vi.waitFor(() => expect(ana.latest.participants).toHaveLength(2))
  return { server, ana, bia }
}

describe('reactions over the wire', () => {
  it('reaches everyone in the room, the sender included, without any token', async () => {
    const { ana, bia } = await peopleAtATable()

    expect((await bia.react('love')).ok).toBe(true)
    await vi.waitFor(() => expect(ana.reactions).toHaveLength(1))
    await vi.waitFor(() => expect(bia.reactions).toHaveLength(1))

    expect(ana.reactions[0]).toMatchObject({
      kind: 'love',
      participantId: bia.session?.participantId,
    })
    expect(Object.keys(ana.reactions[0] ?? {}).sort()).toEqual(['id', 'kind', 'participantId'])
    expect(ana.rawReactions[0]).not.toContain(bia.session?.token ?? 'no-token')
  })

  it('is never part of the room state', async () => {
    const { ana, bia } = await peopleAtATable()
    const statesBefore = ana.states.length
    await bia.react('funny')
    await vi.waitFor(() => expect(ana.reactions).toHaveLength(1))
    expect(ana.states).toHaveLength(statesBefore)
  })

  it('answers RATE_LIMITED to a second reaction inside the cooldown and does not deliver it', async () => {
    const { ana, bia } = await peopleAtATable()

    expect((await bia.react('agree')).ok).toBe(true)
    const second = await bia.react('agree')

    expect(second).toEqual({ ok: false, error: 'RATE_LIMITED' })
    await vi.waitFor(() => expect(ana.reactions).toHaveLength(1))
  })

  it('refuses an unknown kind', async () => {
    const { bia } = await peopleAtATable()
    expect(await bia.react('tomato')).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('is refused for everyone once the facilitator switched reactions off', async () => {
    const { ana, bia } = await peopleAtATable()

    expect((await bia.setReactionsEnabled(false)).ok).toBe(false)
    expect((await ana.setReactionsEnabled(false)).ok).toBe(true)
    await vi.waitFor(() => expect(bia.latest.reactionsEnabled).toBe(false))

    expect(await bia.react('love')).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(ana.reactions).toHaveLength(0)

    expect((await ana.setReactionsEnabled(true)).ok).toBe(true)
    await vi.waitFor(() => expect(bia.latest.reactionsEnabled).toBe(true))
  })

  it('never goes out after the switch-off when both arrive at the same time', async () => {
    const { ana, bia } = await peopleAtATable()

    const [switched, reacted] = await Promise.all([
      ana.setReactionsEnabled(false),
      bia.react('love'),
    ])
    expect(switched.ok).toBe(true)
    // The room lock orders the two: a reaction either went out before the switch, or was refused.
    if (reacted.ok) {
      await vi.waitFor(() => expect(ana.reactions).toHaveLength(1))
    } else {
      expect(reacted).toEqual({ ok: false, error: 'FORBIDDEN' })
      expect(ana.reactions).toHaveLength(0)
    }
    await vi.waitFor(() => expect(bia.latest.reactionsEnabled).toBe(false))
    expect(await bia.react('funny')).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('does not reach a participant the facilitator removed', async () => {
    const { server, ana, bia } = await peopleAtATable()
    const cai = await server.connectClient()
    await cai.joinRoom(ana.session?.roomId ?? '', 'Cai')
    await vi.waitFor(() => expect(ana.latest.participants).toHaveLength(3))

    await ana.socket.emitWithAck('participant:remove', {
      participantId: bia.session?.participantId ?? '',
    })
    await vi.waitFor(() => expect(ana.latest.participants).toHaveLength(2))
    expect((await cai.react('celebrate')).ok).toBe(true)

    await vi.waitFor(() => expect(ana.reactions).toHaveLength(1))
    expect(bia.reactions).toHaveLength(0)
  })

  it('is refused in a retro room', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    await ana.createRetro('Ana')
    expect(await ana.react('love')).toEqual({ ok: false, error: 'WRONG_MODE' })
    expect(await ana.signal('hand')).toEqual({ ok: false, error: 'WRONG_MODE' })
    expect(await ana.setReactionsEnabled(false)).toEqual({ ok: false, error: 'WRONG_MODE' })
  })

  it('stops one person at the per-minute budget, even after the cooldown has passed', async () => {
    let clock = 1_000_000
    const server = await startServer({
      now: () => clock,
      personReactionsPerMinute: 3,
      eventsPerTenSeconds: 1_000,
    })
    const ana = await server.connectClient()
    await ana.createPoker('Ana')
    const sent = []
    for (let index = 0; index < 4; index++) {
      sent.push(await ana.react('agree'))
      clock += REACTION_COOLDOWN_MS + 1
    }

    expect(sent.map(({ ok }) => ok)).toEqual([true, true, true, false])
    expect(sent[3]).toEqual({ ok: false, error: 'RATE_LIMITED' })
    await vi.waitFor(() => expect(ana.reactions).toHaveLength(3))

    clock += 60_000
    expect((await ana.react('agree')).ok).toBe(true)
  })

  it('stops the whole room at the per-room budget, whoever sends', async () => {
    let clock = 1_000_000
    const server = await startServer({ now: () => clock, roomReactionsPerMinute: 2 })
    const ana = await server.connectClient()
    const bia = await server.connectClient()
    await ana.createPoker('Ana')
    await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')

    expect((await ana.react('love')).ok).toBe(true)
    expect((await bia.react('love')).ok).toBe(true)
    clock += REACTION_COOLDOWN_MS + 1
    expect(await ana.react('love')).toEqual({ ok: false, error: 'RATE_LIMITED' })
    expect(await bia.react('love')).toEqual({ ok: false, error: 'RATE_LIMITED' })
    await vi.waitFor(() => expect(ana.reactions).toHaveLength(2))
  })
})

describe('signals over the wire', () => {
  it('shows a raised signal to everyone and clears it with the next round', async () => {
    const { ana, bia } = await peopleAtATable()
    const biaId = bia.session?.participantId ?? ''

    expect((await bia.signal('context')).ok).toBe(true)
    await vi.waitFor(() => expect(ana.signalOf(biaId)).toBe('context'))

    expect((await ana.socket.emitWithAck('round:reset')).ok).toBe(true)
    await vi.waitFor(() => expect(ana.signalOf(biaId)).toBeNull())
    await vi.waitFor(() => expect(bia.signalOf(biaId)).toBeNull())
  })

  it('survives a reconnect with the token and is seen by someone who joins later', async () => {
    const { server, ana, bia } = await peopleAtATable()
    const biaId = bia.session?.participantId ?? ''
    await bia.signal('hand')
    await vi.waitFor(() => expect(ana.signalOf(biaId)).toBe('hand'))

    bia.socket.disconnect()
    await vi.waitFor(() =>
      expect(ana.latest.participants.find(({ id }) => id === biaId)?.connected).toBe(false),
    )
    const returning = await server.connectClient()
    await returning.joinRoom(ana.session?.roomId ?? '', 'Bia', bia.session?.token)
    await vi.waitFor(() => expect(returning.signalOf(biaId)).toBe('hand'))

    await ana.react('love')
    await vi.waitFor(() => expect(returning.reactions).toHaveLength(1))

    const late = await server.connectClient()
    await late.joinRoom(ana.session?.roomId ?? '', 'Dani')
    await vi.waitFor(() => expect(late.signalOf(biaId)).toBe('hand'))
    expect(late.reactions).toHaveLength(0)
  })

  it('answers RATE_LIMITED to signal changes inside the cooldown and keeps the accepted one', async () => {
    let clock = 1_000_000
    const server = await startServer({ now: () => clock, eventsPerTenSeconds: 1_000 })
    const ana = await server.connectClient()
    await ana.createPoker('Ana')
    const anaId = ana.session?.participantId ?? ''

    expect((await ana.signal('hand')).ok).toBe(true)
    expect(await ana.signal(null)).toEqual({ ok: false, error: 'RATE_LIMITED' })
    await vi.waitFor(() => expect(ana.signalOf(anaId)).toBe('hand'))

    clock += SIGNAL_COOLDOWN_MS + 1
    expect((await ana.signal(null)).ok).toBe(true)
    await vi.waitFor(() => expect(ana.signalOf(anaId)).toBeNull())
  })

  it('does not send the room the same state again when the signal did not change', async () => {
    let clock = 1_000_000
    const server = await startServer({ now: () => clock })
    const ana = await server.connectClient()
    const bia = await server.connectClient()
    await ana.createPoker('Ana')
    await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')
    await bia.signal('time')
    await vi.waitFor(() => expect(ana.signalOf(bia.session?.participantId ?? '')).toBe('time'))
    const statesBefore = ana.states.length

    clock += SIGNAL_COOLDOWN_MS + 1
    expect((await bia.signal('time')).ok).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(ana.states).toHaveLength(statesBefore)
  })

  it('refuses a signal that is not in the catalog', async () => {
    const { bia } = await peopleAtATable()
    const result = await bia.socket.emitWithAck('signal:set', { signal: 'x' } as never)
    expect(result).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })
})
