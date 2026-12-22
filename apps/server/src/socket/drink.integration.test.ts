import type {
  ClientToServerEvents,
  PokerRoomView,
  RoomView,
  ServerToClientEvents,
} from '@sprintkit/shared'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.ts'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

const openSockets: ClientSocket[] = []
const openApps: Array<ReturnType<typeof buildApp>> = []

async function serverUrl() {
  const server = buildApp({ maintenanceIntervalMs: 0, revealHoldMs: 0 })
  openApps.push(server)
  await server.app.listen({ port: 0, host: '127.0.0.1' })
  const address = server.app.server.address()
  if (!address || typeof address === 'string') throw new Error('Server has no TCP address')
  return `http://127.0.0.1:${address.port}`
}

async function client(url: string) {
  const socket: ClientSocket = connect(url, { transports: ['websocket'], forceNew: true })
  openSockets.push(socket)
  const states: RoomView[] = []
  socket.on('room:state', (view) => states.push(view))
  await new Promise<void>((resolve) => socket.once('connect', () => resolve()))
  return { socket, states }
}

async function twoPeople() {
  const url = await serverUrl()
  const ana = await client(url)
  const bia = await client(url)
  const created = await ana.socket.emitWithAck('room:create', {
    name: 'Ana',
    kind: 'poker',
    deck: 'fibonacci',
  })
  if (!created.ok) throw new Error('Ana could not create the room')
  const joined = await bia.socket.emitWithAck('room:join', {
    roomId: created.data.roomId,
    name: 'Bia',
  })
  if (!joined.ok) throw new Error('Bia could not join the room')
  const drinkOfBia = () =>
    (ana.states.at(-1) as PokerRoomView | undefined)?.participants.find(
      ({ id }) => id === joined.data.participantId,
    )?.drink
  return { ana, bia, drinkOfBia }
}

afterEach(async () => {
  for (const socket of openSockets.splice(0)) socket.disconnect()
  for (const server of openApps.splice(0)) await server.app.close()
})

describe('drink', () => {
  it('tells the whole room what someone is drinking', async () => {
    const { bia, drinkOfBia } = await twoPeople()

    expect((await bia.socket.emitWithAck('participant:drink:set', { drink: 'tea' })).ok).toBe(true)

    await vi.waitFor(() => expect(drinkOfBia()).toBe('tea'))
  })

  it('refuses a drink that is not on the menu', async () => {
    const { bia } = await twoPeople()

    const answer = await bia.socket.emitWithAck('participant:drink:set', {
      drink: 'lava' as 'tea',
    })

    expect(answer).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('refuses a connection that has not entered a room', async () => {
    const loner = await client(await serverUrl())

    expect(await loner.socket.emitWithAck('participant:drink:set', { drink: 'tea' })).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })
})
