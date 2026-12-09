import { describe, expect, it } from 'vitest'
import { createRetroRoom } from './retro-rules.ts'
import { addParticipant, buildRoom, expectOk } from './room-fixtures.ts'
import { regenerateAvatar } from './room-rules.ts'
import { toRoomView } from './room-view.ts'

describe('avatar seed', () => {
  it('starts as the participant id, for the creator and for newcomers', () => {
    const room = addParticipant(buildRoom(), 'Bia', 'p2', 2000)
    expect(room.participants.p1?.avatarSeed).toBe('p1')
    expect(room.participants.p2?.avatarSeed).toBe('p2')
  })

  it('starts as the participant id in a retro room too', () => {
    const room = createRetroRoom({
      roomId: 'room-1',
      facilitatorName: 'Ana',
      facilitatorId: 'p1',
      facilitatorToken: 't1',
      columns: [{ id: 'c1', title: 'Went well', tone: 'neutral' }],
      now: 1000,
    })
    expect(room.participants.p1?.avatarSeed).toBe('p1')
  })

  it('is part of the public participant view', () => {
    const room = addParticipant(buildRoom(), 'Bia', 'p2', 2000)
    const view = toRoomView(room, 'p1', 3000)
    expect(view.participants.map((participant) => participant.avatarSeed)).toEqual(['p1', 'p2'])
  })
})

describe('regenerateAvatar', () => {
  it('changes only the seed of the participant who asked', () => {
    const room = addParticipant(buildRoom(), 'Bia', 'p2', 2000)
    const updated = expectOk(regenerateAvatar(room, 'p2', 'fresh-seed'))
    expect(updated.participants.p2?.avatarSeed).toBe('fresh-seed')
    expect(updated.participants.p2?.name).toBe('Bia')
    expect(updated.participants.p1?.avatarSeed).toBe('p1')
  })

  it('refuses someone who is not in the room', () => {
    const result = regenerateAvatar(buildRoom(), 'ghost', 'fresh-seed')
    expect(result).toEqual({ ok: false, error: 'FORBIDDEN' })
  })
})
