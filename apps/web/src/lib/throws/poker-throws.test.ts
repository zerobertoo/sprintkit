import { THROW_AIM, type ThrowThrownEvent } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { describeThrowAnnouncement } from './poker-throws.ts'

function throwEvent(overrides: Partial<ThrowThrownEvent>): ThrowThrownEvent {
  return {
    id: 'evt',
    kind: 'confetti',
    aim: { type: THROW_AIM.table },
    authorName: null,
    ...overrides,
  }
}

describe('describeThrowAnnouncement', () => {
  it('names the author when the throw is named', () => {
    const event = throwEvent({ authorName: 'Caio' })
    expect(describeThrowAnnouncement(event, 'viewer')).toEqual({
      kind: 'named',
      authorName: 'Caio',
    })
  })

  it('tells the viewer about an anonymous throw at their own seat', () => {
    const event = throwEvent({ aim: { type: THROW_AIM.seat, participantId: 'viewer' } })
    expect(describeThrowAnnouncement(event, 'viewer')).toEqual({ kind: 'to-you' })
  })

  it('stays silent about an anonymous throw at another seat or at the table', () => {
    const atOther = throwEvent({ aim: { type: THROW_AIM.seat, participantId: 'other' } })
    expect(describeThrowAnnouncement(atOther, 'viewer')).toEqual({ kind: 'none' })
    expect(describeThrowAnnouncement(throwEvent({}), 'viewer')).toEqual({ kind: 'none' })
  })
})
