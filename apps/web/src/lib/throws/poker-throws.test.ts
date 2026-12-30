import { THROW_AIM, type ThrowThrownEvent } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { landsOnViewer } from './poker-throws.ts'

function throwEvent(overrides: Partial<ThrowThrownEvent>): ThrowThrownEvent {
  return {
    id: 'evt',
    kind: 'confetti',
    aim: { type: THROW_AIM.table },
    throwerId: 'someone',
    ...overrides,
  }
}

describe('landsOnViewer', () => {
  it('is true for a throw at the seat of the viewer', () => {
    const event = throwEvent({ aim: { type: THROW_AIM.seat, participantId: 'viewer' } })
    expect(landsOnViewer(event, 'viewer')).toBe(true)
  })

  it('is false for a throw at another seat or at the table', () => {
    const atOther = throwEvent({ aim: { type: THROW_AIM.seat, participantId: 'other' } })
    expect(landsOnViewer(atOther, 'viewer')).toBe(false)
    expect(landsOnViewer(throwEvent({}), 'viewer')).toBe(false)
  })
})
