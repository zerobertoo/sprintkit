import type {
  Ack,
  ClientToServerEvents,
  PokerRoomView,
  ServerToClientEvents,
  Session,
} from '@sprintkit/shared'
import { ERROR_CODE, PHASE, ROOM_KIND } from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

class Client {
  readonly states: PokerRoomView[] = []
  session: Session | null = null
  readonly socket: ClientSocket

  private constructor(socket: ClientSocket) {
    this.socket = socket
    socket.on('room:state', (view) => {
      if (view.kind === ROOM_KIND.poker) this.states.push(view)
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

  async joinRoom(roomId: string, name: string) {
    const result = await this.socket.emitWithAck('room:join', { roomId, name })
    if (result.ok) this.session = result.data
    return result
  }

  setGroups(groups: unknown): Promise<Ack> {
    return this.socket.emitWithAck('groups:set', { groups } as never)
  }

  chooseGroup(groupId: string | null, participantId?: string): Promise<Ack> {
    return this.socket.emitWithAck('participant:group:set', { groupId, participantId })
  }

  openTurn(groupId: string | null): Promise<Ack> {
    return this.socket.emitWithAck('group:turn:set', { groupId })
  }

  vote(card: string): Promise<Ack> {
    return this.socket.emitWithAck('vote:cast', { card })
  }

  get latest(): PokerRoomView {
    const view = this.states.at(-1)
    if (!view) throw new Error('No poker state received yet')
    return view
  }
}

const openClients: Client[] = []
const openApps: Array<ReturnType<typeof buildApp>> = []

async function startServer(options: { revealHoldMs?: number } = {}) {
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

async function tableWithGroups(options: { revealHoldMs?: number } = {}) {
  const server = await startServer(options)
  const ana = await server.connectClient()
  const bia = await server.connectClient()
  const caio = await server.connectClient()
  await ana.createPoker('Ana')
  const roomId = ana.session?.roomId ?? ''
  await bia.joinRoom(roomId, 'Bia')
  await caio.joinRoom(roomId, 'Caio')
  await vi.waitFor(() => expect(ana.latest.participants).toHaveLength(3))
  expect(
    (
      await ana.setGroups([
        { id: null, name: 'Dev' },
        { id: null, name: 'QA' },
      ])
    ).ok,
  ).toBe(true)
  await vi.waitFor(() => expect(ana.latest.groups).toHaveLength(2))
  const [dev, qa] = ana.latest.groups
  if (!dev || !qa) throw new Error('Groups were not created')
  expect((await bia.chooseGroup(dev.id)).ok).toBe(true)
  expect((await caio.chooseGroup(qa.id)).ok).toBe(true)
  return { ana, bia, caio, dev, qa }
}

describe('group turns over the wire', () => {
  it('lets only the group in turn vote, and keeps each group result', async () => {
    const { ana, bia, caio, dev, qa } = await tableWithGroups()

    expect((await ana.openTurn(dev.id)).ok).toBe(true)
    expect((await bia.vote('5')).ok).toBe(true)
    expect(await caio.vote('8')).toEqual({ ok: false, error: ERROR_CODE.forbidden })

    expect((await ana.socket.emitWithAck('round:reveal')).ok).toBe(true)
    for (const client of [ana, bia, caio]) {
      await vi.waitFor(() =>
        expect(
          client.latest.groupResults.map(({ groupId, value }) => ({ groupId, value })),
        ).toEqual([{ groupId: dev.id, value: '5' }]),
      )
    }

    expect((await ana.openTurn(qa.id)).ok).toBe(true)
    await vi.waitFor(() => expect(ana.latest.activeGroupId).toBe(qa.id))
    const devResult = ana.latest.groupResults.find(({ groupId }) => groupId === dev.id)
    expect(devResult?.value).toBe('5')
    expect(
      ana.latest.groupResults.find(({ groupId }) => groupId === qa.id)?.value ?? null,
    ).toBeNull()
  })

  it('keeps the group in turn hidden during the reveal hold while earlier results stay', async () => {
    const { ana, bia, caio, dev, qa } = await tableWithGroups({ revealHoldMs: 400 })

    await ana.openTurn(dev.id)
    await bia.vote('5')
    await ana.socket.emitWithAck('round:reveal')
    await vi.waitFor(() => expect(bia.latest.phase).toBe(PHASE.revealing))
    expect(bia.latest.groupResults.find(({ groupId }) => groupId === dev.id)).toBeUndefined()
    await vi.waitFor(() => expect(bia.latest.phase).toBe(PHASE.revealed), { timeout: 2000 })
    expect(bia.latest.groupResults.find(({ groupId }) => groupId === dev.id)?.value).toBe('5')

    await ana.openTurn(qa.id)
    await caio.vote('8')
    await ana.socket.emitWithAck('round:reveal')
    await vi.waitFor(() => expect(bia.latest.phase).toBe(PHASE.revealing))
    expect(bia.latest.groupResults.find(({ groupId }) => groupId === dev.id)?.value).toBe('5')
    expect(bia.latest.groupResults.find(({ groupId }) => groupId === qa.id)).toBeUndefined()
    expect(JSON.stringify(bia.latest.groupResults)).not.toContain('"8"')
    expect('votes' in bia.latest).toBe(false)

    await vi.waitFor(() => expect(bia.latest.phase).toBe(PHASE.revealed), { timeout: 2000 })
    expect(bia.latest.groupResults.find(({ groupId }) => groupId === qa.id)?.value).toBe('8')
  })

  it('clears every result and the turn on a new card', async () => {
    const { ana, bia, dev } = await tableWithGroups()
    await ana.openTurn(dev.id)
    await bia.vote('5')
    await ana.socket.emitWithAck('round:reveal')
    await vi.waitFor(() => expect(ana.latest.groupResults).toHaveLength(1))

    expect((await ana.socket.emitWithAck('card:next')).ok).toBe(true)
    await vi.waitFor(() => expect(ana.latest.groupResults).toEqual([]))
    expect(ana.latest.activeGroupId).toBeNull()
  })

  it('lets the facilitator confirm a final that everyone sees, and keeps it in the history', async () => {
    const { ana, bia, caio, dev } = await tableWithGroups()
    await ana.openTurn(dev.id)
    await bia.vote('5')
    await ana.socket.emitWithAck('round:reveal')
    await vi.waitFor(() => expect(bia.latest.groupResults).toHaveLength(1))

    expect(
      (await ana.socket.emitWithAck('group:final:set', { groupId: dev.id, card: '8' })).ok,
    ).toBe(true)
    for (const client of [ana, bia, caio]) {
      await vi.waitFor(() =>
        expect(client.latest.groupResults[0]).toMatchObject({
          proposal: '5',
          final: '8',
          value: '8',
        }),
      )
    }

    expect((await ana.socket.emitWithAck('card:next')).ok).toBe(true)
    for (const client of [ana, bia, caio]) {
      await vi.waitFor(() => expect(client.latest.history).toHaveLength(1))
      expect(client.latest.history[0]?.entries[0]).toEqual({
        groupName: 'Dev',
        value: '8',
        confirmed: true,
      })
    }
  })

  it('refuses a final from a guest and an invalid final', async () => {
    const { ana, bia, dev } = await tableWithGroups()
    await ana.openTurn(dev.id)
    await bia.vote('5')
    await ana.socket.emitWithAck('round:reveal')
    await vi.waitFor(() => expect(ana.latest.groupResults).toHaveLength(1))
    expect(await bia.socket.emitWithAck('group:final:set', { groupId: dev.id, card: '8' })).toEqual(
      {
        ok: false,
        error: ERROR_CODE.forbidden,
      },
    )
    const invalid = { ok: false, error: ERROR_CODE.invalidPayload }
    expect(
      await ana.socket.emitWithAck('group:final:set', { groupId: dev.id, card: '999' }),
    ).toEqual(invalid)
    expect(await ana.socket.emitWithAck('group:final:set', { groupId: dev.id, card: '' })).toEqual(
      invalid,
    )
    expect(await ana.socket.emitWithAck('group:final:set', { card: '8' } as never)).toEqual(invalid)
  })

  it('switches the total off and back on', async () => {
    const { ana, bia } = await tableWithGroups()
    expect((await ana.socket.emitWithAck('total:set', { enabled: false })).ok).toBe(true)
    await vi.waitFor(() => expect(bia.latest.totalEnabled).toBe(false))
    expect((await ana.socket.emitWithAck('total:set', { enabled: true })).ok).toBe(true)
    await vi.waitFor(() => expect(bia.latest.totalEnabled).toBe(true))
  })

  it('lets a participant choose their own group but not move someone else', async () => {
    const { ana, bia, caio, dev } = await tableWithGroups()
    expect(await bia.chooseGroup(dev.id, caio.session?.participantId)).toEqual({
      ok: false,
      error: ERROR_CODE.forbidden,
    })
    expect((await ana.chooseGroup(dev.id, caio.session?.participantId)).ok).toBe(true)
  })

  it('refuses guests changing groups, turns, the total and the card', async () => {
    const { bia, dev } = await tableWithGroups()
    const forbidden = { ok: false, error: ERROR_CODE.forbidden }
    expect(await bia.setGroups([{ id: null, name: 'X' }])).toEqual(forbidden)
    expect(await bia.openTurn(dev.id)).toEqual(forbidden)
    expect(await bia.socket.emitWithAck('total:set', { enabled: false })).toEqual(forbidden)
    expect(await bia.socket.emitWithAck('card:next')).toEqual(forbidden)
  })

  it('refuses malformed group payloads', async () => {
    const { ana } = await tableWithGroups()
    const invalid = { ok: false, error: ERROR_CODE.invalidPayload }
    expect(await ana.setGroups([{ id: null, name: 'x'.repeat(21) }])).toEqual(invalid)
    expect(
      await ana.setGroups([
        { id: null, name: 'Dev' },
        { id: null, name: 'dev' },
      ]),
    ).toEqual(invalid)
    expect(await ana.setGroups('Dev')).toEqual(invalid)
    expect(await ana.socket.emitWithAck('total:set', { enabled: 'yes' } as never)).toEqual(invalid)
    expect(await ana.socket.emitWithAck('group:turn:set', { groupId: 7 } as never)).toEqual(invalid)
    expect(await ana.socket.emitWithAck('participant:group:set', { groupId: '' })).toEqual(invalid)
    expect(await ana.socket.emitWithAck('participant:group:set', {} as never)).toEqual(invalid)
  })

  it('leaves a room without groups voting, revealing and resetting as before', async () => {
    const server = await startServer()
    const ana = await server.connectClient()
    const bia = await server.connectClient()
    await ana.createPoker('Ana')
    await bia.joinRoom(ana.session?.roomId ?? '', 'Bia')
    await vi.waitFor(() => expect(ana.latest.participants).toHaveLength(2))

    expect((await bia.vote('3')).ok).toBe(true)
    expect((await ana.socket.emitWithAck('round:reveal')).ok).toBe(true)
    await vi.waitFor(() => expect(ana.latest.cards).not.toBeNull())
    expect((await ana.socket.emitWithAck('round:reset')).ok).toBe(true)
    await vi.waitFor(() => expect(ana.latest.round).toBe(2))
    expect(ana.latest.groupResults).toEqual([])
  })
})
