import { afterEach, describe, expect, it } from 'vitest'
import { buildApp } from './app.ts'

const apps: ReturnType<typeof buildApp>['app'][] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close()
})

async function setup() {
  const { app } = buildApp({ maintenanceIntervalMs: 0 })
  apps.push(app)
  const created = await app.inject({ method: 'POST', url: '/api/teams' })
  return { app, ...(created.json() as { inviteSecret: string; adminSecret: string }) }
}

describe('team routes', () => {
  it('lets the invite link read but not change the roster', async () => {
    const { app, inviteSecret, adminSecret } = await setup()
    const add = await app.inject({
      method: 'POST',
      url: `/api/teams/admin/${adminSecret}/roster`,
      payload: { name: 'Ana' },
    })
    expect(add.statusCode).toBe(200)
    const read = await app.inject({ method: 'GET', url: `/api/teams/invite/${inviteSecret}` })
    expect(read.json().roster).toEqual(['Ana'])
    const forged = await app.inject({
      method: 'POST',
      url: `/api/teams/admin/${inviteSecret}/roster`,
      payload: { name: 'Eve' },
    })
    expect(forged.statusCode).toBe(404)
  })

  it('draws, then stops honoring a rotated invite link', async () => {
    const { app, inviteSecret, adminSecret } = await setup()
    await app.inject({
      method: 'POST',
      url: `/api/teams/admin/${adminSecret}/roster`,
      payload: { name: 'Ana' },
    })
    const draw = await app.inject({ method: 'POST', url: `/api/teams/admin/${adminSecret}/draw` })
    expect(draw.json().chooser).toBe('Ana')
    await app.inject({ method: 'POST', url: `/api/teams/admin/${adminSecret}/rotate-invite` })
    const old = await app.inject({ method: 'GET', url: `/api/teams/invite/${inviteSecret}` })
    expect(old.statusCode).toBe(404)
  })

  it('limits team creation by the address the proxy appended, not the forged one', async () => {
    const { app } = buildApp({ maintenanceIntervalMs: 0, createRoomsPerMinute: 1 })
    apps.push(app)
    const createFrom = async (forwardedFor: string) => {
      const headers = { 'x-forwarded-for': forwardedFor }
      return (await app.inject({ method: 'POST', url: '/api/teams', headers })).statusCode
    }
    expect(await createFrom('203.0.113.1')).toBe(200)
    expect(await createFrom('203.0.113.2')).toBe(200)
    expect(await createFrom('198.51.100.9, 203.0.113.1')).toBe(429)
  })

  it('counts wrong codes against the creation limit', async () => {
    const { app } = buildApp({
      maintenanceIntervalMs: 0,
      accessCode: 'sesame',
      createRoomsPerMinute: 1,
    })
    apps.push(app)
    const createWith = async (code: string) => {
      const headers = { 'x-access-code': code }
      return (await app.inject({ method: 'POST', url: '/api/teams', headers })).statusCode
    }
    expect(await createWith('wrong')).toBe(401)
    expect(await createWith('sesame')).toBe(429)
  })

  it('answers 404 for unknown secrets and 400 for a bad name', async () => {
    const { app, adminSecret } = await setup()
    expect((await app.inject({ method: 'GET', url: '/api/teams/admin/nope' })).statusCode).toBe(404)
    const bad = await app.inject({
      method: 'POST',
      url: `/api/teams/admin/${adminSecret}/roster`,
      payload: { name: 42 },
    })
    expect(bad.statusCode).toBe(400)
  })
})
