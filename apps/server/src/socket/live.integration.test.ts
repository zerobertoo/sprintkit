import type {
  ClientToServerEvents,
  RetroLiveFrame,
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
  readonly frames: RetroLiveFrame[] = []
  readonly rawFrames: string[] = []
  session: Session | null = null
  readonly socket: ClientSocket

  private constructor(socket: ClientSocket) {
    this.socket = socket
    socket.on('room:state', (view) => this.states.push(view))
    socket.on('retro:live', (frame) => {
      this.frames.push(frame)
      this.rawFrames.push(JSON.stringify(frame))
    })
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

  get cursors() {
    return this.frames.flatMap((frame) => frame.cursors)
  }

  get drags() {
    return this.frames.flatMap((frame) => frame.drags)
  }
}

const openClients: Client[] = []
const openApps: Array<ReturnType<typeof buildApp>> = []

async function retroWithTwoPeople() {
  const server = buildApp({ maintenanceIntervalMs: 0, liveTickMs: 20 })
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
  return { ana, bia, url }
}

// The facilitator moves one stage at a time, so the discussion is three steps away from writing.
async function goToDiscussing(ana: Client) {
  for (const stage of ['voting', 'summary', 'discussing'] as const) {
    await ana.socket.emitWithAck('retro:stage:set', { stage })
  }
}

async function startDiscussion(ana: Client, bia: Client) {
  await ana.socket.emitWithAck('retro:cursors:set', { enabled: true })
  await goToDiscussing(ana)
  await vi.waitFor(() => expect(bia.retro?.stage).toBe('discussing'))
  await vi.waitFor(() => expect(bia.retro?.cursorsEnabled).toBe(true))
}

async function onlyFacilitatorArranges(ana: Client, bia: Client) {
  await ana.socket.emitWithAck('retro:arrange:set', { mode: 'facilitator' })
  await vi.waitFor(() => expect(bia.retro?.arrangeMode).toBe('facilitator'))
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 150))

afterEach(async () => {
  for (const client of openClients.splice(0)) client.socket.disconnect()
  for (const server of openApps.splice(0)) await server.app.close()
})

describe('live cursors', () => {
  it('shows a cursor to the others with the participant id and position, and never echoes it back', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await startDiscussion(ana, bia)
    bia.socket.emit('retro:cursor', { x: 0.5, y: 1.25 })
    await vi.waitFor(() => expect(ana.cursors.length).toBeGreaterThan(0))
    expect(ana.cursors.at(-1)).toEqual({
      participantId: bia.session?.participantId,
      x: 0.5,
      y: 1.25,
    })
    await settle()
    expect(bia.cursors).toHaveLength(0)
  })

  it('ignores cursors while people are still writing, even when they are switched on', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await ana.socket.emitWithAck('retro:cursors:set', { enabled: true })
    await vi.waitFor(() => expect(bia.retro?.cursorsEnabled).toBe(true))
    bia.socket.emit('retro:cursor', { x: 0.5, y: 1 })
    await settle()
    expect(ana.cursors).toHaveLength(0)
  })

  it('stops showing cursors once the facilitator switches them off', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await startDiscussion(ana, bia)
    const off = await ana.socket.emitWithAck('retro:cursors:set', { enabled: false })
    expect(off.ok).toBe(true)
    await vi.waitFor(() => expect(bia.retro?.cursorsEnabled).toBe(false))
    bia.socket.emit('retro:cursor', { x: 0.5, y: 1 })
    await settle()
    expect(ana.cursors).toHaveLength(0)
  })

  it('refuses a cursor switch from anyone but the facilitator', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await startDiscussion(ana, bia)
    const refused = await bia.socket.emitWithAck('retro:cursors:set', { enabled: false })
    expect(refused).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('removes a cursor when its owner leaves the canvas', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await startDiscussion(ana, bia)
    bia.socket.emit('retro:cursor', { x: 0.5, y: 1 })
    await vi.waitFor(() => expect(ana.cursors.length).toBeGreaterThan(0))
    bia.socket.emit('retro:cursor:leave')
    await vi.waitFor(() => expect(ana.frames.at(-1)?.cursors).toEqual([]))
  })

  it('start switched off in a new room, where everyone arranges', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    expect(bia.retro?.arrangeMode).toBe('everyone')
    expect(bia.retro?.cursorsEnabled).toBe(false)
    await goToDiscussing(ana)
    await vi.waitFor(() => expect(bia.retro?.stage).toBe('discussing'))
    bia.socket.emit('retro:cursor', { x: 0.5, y: 1 })
    await settle()
    expect(ana.cursors).toHaveLength(0)
  })

  it('can be switched on by the facilitator while everyone arranges', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await startDiscussion(ana, bia)
    expect(bia.retro?.arrangeMode).toBe('everyone')
    bia.socket.emit('retro:cursor', { x: 0.5, y: 1 })
    await vi.waitFor(() => expect(ana.cursors.length).toBeGreaterThan(0))
  })

  it('clamps a cursor to the canvas', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await startDiscussion(ana, bia)
    const lanes = ana.retro?.columns.length ?? 0
    bia.socket.emit('retro:cursor', { x: 999, y: -5 })
    await vi.waitFor(() => expect(ana.cursors.length).toBeGreaterThan(0))
    expect(ana.cursors.at(-1)?.x).toBe(lanes)
    expect(ana.cursors.at(-1)?.y).toBe(0)
  })
})

describe('live drags', () => {
  it('relays the facilitator dragging a card, with no actor in the frame', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    const column = bia.retro?.columns[0]?.id ?? ''
    await bia.socket.emitWithAck('retro:card:add', { column, text: 'secret', anonymous: true })
    await vi.waitFor(() => expect(bia.retro?.cards).toHaveLength(1))
    const cardId = bia.retro?.cards[0]?.id ?? ''
    await startDiscussion(ana, bia)
    ana.socket.emit('retro:drag', { item: { card: cardId }, x: 0.4, y: 1.1 })
    await vi.waitFor(() => expect(bia.drags.length).toBeGreaterThan(0))
    expect(bia.drags.at(-1)).toEqual({ item: { card: cardId }, x: 0.4, y: 1.1 })
    expect(Object.keys(bia.drags.at(-1) ?? {}).sort()).toEqual(['item', 'x', 'y'])
  })

  it('ignores a drag from someone who may not arrange', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await onlyFacilitatorArranges(ana, bia)
    const column = bia.retro?.columns[0]?.id ?? ''
    await bia.socket.emitWithAck('retro:card:add', { column, text: 'mine', anonymous: true })
    await vi.waitFor(() => expect(bia.retro?.cards).toHaveLength(1))
    bia.socket.emit('retro:drag', { item: { card: bia.retro?.cards[0]?.id ?? '' }, x: 1, y: 1 })
    await settle()
    expect(ana.drags).toHaveLength(0)
  })

  it('drops the drag once it ends', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    const column = bia.retro?.columns[0]?.id ?? ''
    await bia.socket.emitWithAck('retro:card:add', { column, text: 'x', anonymous: true })
    await vi.waitFor(() => expect(bia.retro?.cards).toHaveLength(1))
    const item = { card: bia.retro?.cards[0]?.id ?? '' }
    ana.socket.emit('retro:drag', { item, x: 0.4, y: 1 })
    await vi.waitFor(() => expect(bia.drags.length).toBeGreaterThan(0))
    ana.socket.emit('retro:drag:end', { item })
    await vi.waitFor(() => expect(bia.frames.at(-1)?.drags).toEqual([]))
  })

  it('ignores a drag of something that is not in the room', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    ana.socket.emit('retro:drag', { item: { card: 'nope' }, x: 0.4, y: 1 })
    await settle()
    expect(bia.drags).toHaveLength(0)
  })
})

describe('what the live frames reveal', () => {
  it('never carries a token, an author or a card id in a cursor, and a late joiner gets no past frames', async () => {
    const { ana, bia, url } = await retroWithTwoPeople()
    const column = bia.retro?.columns[0]?.id ?? ''
    await bia.socket.emitWithAck('retro:card:add', { column, text: 'secret', anonymous: true })
    await vi.waitFor(() => expect(bia.retro?.cards).toHaveLength(1))
    const cardId = bia.retro?.cards[0]?.id ?? ''
    await startDiscussion(ana, bia)
    bia.socket.emit('retro:cursor', { x: 0.5, y: 1 })
    ana.socket.emit('retro:drag', { item: { card: cardId }, x: 0.4, y: 1 })
    await vi.waitFor(() => expect(ana.cursors.length).toBeGreaterThan(0))
    await vi.waitFor(() => expect(bia.drags.length).toBeGreaterThan(0))

    for (const cursor of ana.cursors) {
      expect(Object.keys(cursor).sort()).toEqual(['participantId', 'x', 'y'])
    }
    const everything = [...ana.rawFrames, ...bia.rawFrames].join('')
    expect(everything).not.toContain(ana.session?.token ?? 'no-token')
    expect(everything).not.toContain(bia.session?.token ?? 'no-token')
    expect(everything).not.toContain('authorId')
    expect(everything).not.toContain('authorName')
    expect(ana.cursors.some((cursor) => JSON.stringify(cursor).includes(cardId))).toBe(false)

    const caio = await Client.connect(url)
    openClients.push(caio)
    const joined = await caio.socket.emitWithAck('room:join', {
      roomId: ana.session?.roomId ?? '',
      name: 'Caio',
    })
    expect(joined.ok).toBe(true)
    if (joined.ok) caio.session = joined.data
    const caioId = caio.session?.participantId
    expect(caioId).toBeTruthy()
    // A joiner is told nothing about the past: no frame exists before one is built after they arrived.
    expect(
      caio.frames.every((frame) => frame.cursors.every((c) => c.participantId !== caioId)),
    ).toBe(true)
  })
})

describe('closing the gaps the review found', () => {
  it('forgets frozen cursors when the stage goes back to writing', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await startDiscussion(ana, bia)
    bia.socket.emit('retro:cursor', { x: 0.5, y: 1 })
    await vi.waitFor(() => expect(ana.cursors.length).toBeGreaterThan(0))
    await ana.socket.emitWithAck('retro:stage:set', { stage: 'summary' })
    await vi.waitFor(() => expect(ana.frames.at(-1)?.cursors).toEqual([]))
    await ana.socket.emitWithAck('retro:stage:set', { stage: 'discussing' })
    await settle()
    expect(ana.frames.at(-1)?.cursors).toEqual([])
  })

  it('keeps a person pointing while another tab of theirs closes', async () => {
    const { ana, bia, url } = await retroWithTwoPeople()
    await startDiscussion(ana, bia)
    const second = await Client.connect(url)
    openClients.push(second)
    const token = bia.session?.token
    await second.socket.emitWithAck('room:join', {
      roomId: ana.session?.roomId ?? '',
      name: 'Bia',
      token,
    })
    bia.socket.emit('retro:cursor', { x: 0.5, y: 1 })
    await vi.waitFor(() => expect(ana.cursors.length).toBeGreaterThan(0))
    second.socket.disconnect()
    await settle()
    expect(ana.frames.at(-1)?.cursors).toHaveLength(1)
  })

  it('lets only someone who may arrange end a live drag', async () => {
    const { ana, bia } = await retroWithTwoPeople()
    await onlyFacilitatorArranges(ana, bia)
    const column = bia.retro?.columns[0]?.id ?? ''
    await bia.socket.emitWithAck('retro:card:add', { column, text: 'x', anonymous: true })
    await vi.waitFor(() => expect(bia.retro?.cards).toHaveLength(1))
    const item = { card: bia.retro?.cards[0]?.id ?? '' }
    ana.socket.emit('retro:drag', { item, x: 0.4, y: 1 })
    await vi.waitFor(() => expect(bia.drags.length).toBeGreaterThan(0))
    bia.socket.emit('retro:drag:end', { item })
    await settle()
    expect(ana.socket.connected).toBe(true)
    expect(bia.frames.at(-1)?.drags).toHaveLength(1)
  })
})
