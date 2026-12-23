import type { AddressInfo } from 'node:net'
import { type ClientToServerEvents, ROOM_KIND, type ServerToClientEvents } from '@sprintkit/shared'
import { io, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.ts'

type Client = Socket<ServerToClientEvents, ClientToServerEvents>

const CDN = 'https://openaccess-cdn.clevelandart.org'
const catalog = {
  data: ['900x600', '600x900', '900x900', '900x300'].map((size, id) => {
    const [width, height] = size.split('x')
    return {
      id,
      title: `Painting ${id}`,
      technique: 'oil on canvas',
      images: { web: { url: `${CDN}/${id}.jpg`, width, height, filesize: '1000' } },
    }
  }),
}
const fakeFetch = async (input: string | URL | Request) =>
  String(input).startsWith(CDN)
    ? new Response(Buffer.from([0xff, 0xd8, 1]))
    : Response.json(catalog)

let built: ReturnType<typeof buildApp>
let clients: Client[]
let url: string

beforeEach(async () => {
  built = buildApp({ maintenanceIntervalMs: 0, fetch: fakeFetch })
  await built.app.listen({ port: 0, host: '127.0.0.1' })
  url = `http://127.0.0.1:${(built.app.server.address() as AddressInfo).port}`
  clients = []
})

afterEach(async () => {
  for (const client of clients) client.disconnect()
  await built.app.close()
})

async function connect(): Promise<Client> {
  const client: Client = io(url, { transports: ['websocket'] })
  clients.push(client)
  await new Promise<void>((resolve) => client.on('connect', resolve))
  return client
}

async function createRoom(client: Client): Promise<string> {
  const answer = await client.emitWithAck('room:create', {
    kind: ROOM_KIND.poker,
    name: 'Ana',
    deck: 'fibonacci',
  })
  if (!answer.ok) throw new Error(answer.error)
  return answer.data.roomId
}

describe('wall-pictures:refresh', () => {
  it('lets the facilitator change the pictures and tells every room', async () => {
    const facilitator = await connect()
    await createRoom(facilitator)
    const elsewhere = await connect()
    await createRoom(elsewhere)
    const told = new Promise((resolve) => elsewhere.on('wall-pictures:changed', resolve))

    expect(await facilitator.emitWithAck('wall-pictures:refresh')).toEqual({ ok: true })

    expect(await told).toEqual({ edition: expect.any(Number) })
    expect(await facilitator.emitWithAck('wall-pictures:refresh')).toEqual({
      ok: false,
      error: 'RATE_LIMITED',
    })
  })

  it('says which pictures are up to whoever connects', async () => {
    const client: Client = io(url, { transports: ['websocket'], autoConnect: false })
    clients.push(client)
    const told = new Promise((resolve) => client.on('wall-pictures:changed', resolve))
    client.connect()

    expect(await told).toEqual({ edition: expect.any(Number) })
  })

  it('refuses everybody else', async () => {
    const facilitator = await connect()
    const roomId = await createRoom(facilitator)
    const guest = await connect()
    const stranger = await connect()
    await guest.emitWithAck('room:join', { roomId, name: 'Bia' })

    for (const client of [guest, stranger]) {
      expect(await client.emitWithAck('wall-pictures:refresh')).toEqual({
        ok: false,
        error: 'FORBIDDEN',
      })
    }
  })
})
