import {
  addRosterName,
  chooseChooserManually,
  createRotation,
  drawNextChooser,
  removeRosterName,
  type TeamRecord,
  type TeamStore,
} from '@sprintkit/room-rules'
import { ERROR_CODE } from '@sprintkit/shared'
import type { FastifyInstance } from 'fastify'
import { isAccessCodeValid } from './access-code.ts'
import { clientAddressFrom } from './client-address.ts'
import {
  hashTeamSecret,
  newParticipantId,
  newTeamSecret,
  type RateLimiter,
} from './socket/index.ts'

const MAX_SECRET_LENGTH = 64
const MAX_BODY_NAME_LENGTH = 200

function parseNameBody(
  body: unknown,
): { success: true; data: { name: string } } | { success: false } {
  const name = (body as { name?: unknown } | null)?.name
  if (typeof name !== 'string' || name.length > MAX_BODY_NAME_LENGTH) return { success: false }
  return { success: true, data: { name } }
}

export interface TeamRoutesOptions {
  store: TeamStore
  now: () => number
  createLimiter: RateLimiter
  accessCode?: string
}

function toTeamView(team: TeamRecord) {
  return {
    roster: team.rotation.roster,
    chosenThisCycle: team.rotation.chosenThisCycle,
    lastChooser: team.rotation.lastChooser,
  }
}

export function registerTeamRoutes(app: FastifyInstance, options: TeamRoutesOptions): void {
  const { store } = options
  const findAdmin = (secret: string) =>
    secret.length > MAX_SECRET_LENGTH ? undefined : store.findByAdminHash(hashTeamSecret(secret))

  app.post('/api/teams', async (request, reply) => {
    const address = clientAddressFrom(
      request.socket.remoteAddress ?? '',
      request.headers['x-forwarded-for'],
    )
    if (!options.createLimiter.allow(address)) {
      return reply.code(429).send({ error: ERROR_CODE.rateLimited })
    }
    const provided = request.headers['x-access-code']
    if (
      options.accessCode &&
      !isAccessCodeValid(options.accessCode, typeof provided === 'string' ? provided : undefined)
    ) {
      return reply.code(401).send({ error: ERROR_CODE.unauthorized })
    }
    const inviteSecret = newTeamSecret()
    const adminSecret = newTeamSecret()
    store.create(
      { id: newParticipantId(), rotation: createRotation(), createdAt: options.now() },
      hashTeamSecret(inviteSecret),
      hashTeamSecret(adminSecret),
    )
    return { inviteSecret, adminSecret }
  })

  app.get<{ Params: { secret: string } }>('/api/teams/invite/:secret', async (request, reply) => {
    const { secret } = request.params
    const team =
      secret.length > MAX_SECRET_LENGTH ? undefined : store.findByInviteHash(hashTeamSecret(secret))
    if (!team) return reply.code(404).send({ error: 'NOT_FOUND' })
    return toTeamView(team)
  })

  app.get<{ Params: { secret: string } }>('/api/teams/admin/:secret', async (request, reply) => {
    const team = findAdmin(request.params.secret)
    if (!team) return reply.code(404).send({ error: 'NOT_FOUND' })
    return toTeamView(team)
  })

  app.post<{ Params: { secret: string } }>(
    '/api/teams/admin/:secret/roster',
    async (request, reply) => {
      const team = findAdmin(request.params.secret)
      if (!team) return reply.code(404).send({ error: 'NOT_FOUND' })
      const body = parseNameBody(request.body)
      if (!body.success) return reply.code(400).send({ error: 'INVALID_NAME' })
      const result = addRosterName(team.rotation, body.data.name)
      if (!result.ok) return reply.code(400).send({ error: result.error })
      store.saveRotation(team.id, result.rotation)
      return toTeamView({ ...team, rotation: result.rotation })
    },
  )

  app.post<{ Params: { secret: string } }>(
    '/api/teams/admin/:secret/roster/remove',
    async (request, reply) => {
      const team = findAdmin(request.params.secret)
      if (!team) return reply.code(404).send({ error: 'NOT_FOUND' })
      const body = parseNameBody(request.body)
      if (!body.success) return reply.code(400).send({ error: 'INVALID_NAME' })
      const rotation = removeRosterName(team.rotation, body.data.name)
      store.saveRotation(team.id, rotation)
      return toTeamView({ ...team, rotation })
    },
  )

  app.post<{ Params: { secret: string } }>(
    '/api/teams/admin/:secret/draw',
    async (request, reply) => {
      const team = findAdmin(request.params.secret)
      if (!team) return reply.code(404).send({ error: 'NOT_FOUND' })
      const result = drawNextChooser(team.rotation)
      if (!result.ok) return reply.code(400).send({ error: result.error })
      store.saveRotation(team.id, result.rotation)
      return { chooser: result.chooser, ...toTeamView({ ...team, rotation: result.rotation }) }
    },
  )

  app.post<{ Params: { secret: string } }>(
    '/api/teams/admin/:secret/choose',
    async (request, reply) => {
      const team = findAdmin(request.params.secret)
      if (!team) return reply.code(404).send({ error: 'NOT_FOUND' })
      const body = parseNameBody(request.body)
      if (!body.success) return reply.code(400).send({ error: 'INVALID_NAME' })
      const result = chooseChooserManually(team.rotation, body.data.name)
      if (!result.ok) return reply.code(400).send({ error: result.error })
      store.saveRotation(team.id, result.rotation)
      return { chooser: result.chooser, ...toTeamView({ ...team, rotation: result.rotation }) }
    },
  )

  app.post<{ Params: { secret: string } }>(
    '/api/teams/admin/:secret/rotate-invite',
    async (request, reply) => {
      const team = findAdmin(request.params.secret)
      if (!team) return reply.code(404).send({ error: 'NOT_FOUND' })
      const inviteSecret = newTeamSecret()
      store.replaceInviteHash(team.id, hashTeamSecret(inviteSecret))
      return { inviteSecret }
    },
  )
}
