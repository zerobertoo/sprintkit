import { describe, expect, it } from 'vitest'
import { sendThrowPayloadSchema, setThrowsEnabledPayloadSchema } from './schemas.ts'
import {
  isSeatThrowKind,
  MAX_SEAT_THROWS_PER_TARGET_PER_MINUTE,
  SEAT_THROW_KINDS,
  THROW_AIM,
  THROW_KINDS,
} from './throws.ts'

describe('throw kinds', () => {
  it('offers the same four items as the retro', () => {
    expect(THROW_KINDS).toEqual(['paper-plane', 'paper-ball', 'tomato', 'confetti'])
  })

  it('keeps the tomato away from seats', () => {
    expect(SEAT_THROW_KINDS).toEqual(['confetti', 'paper-plane', 'paper-ball'])
    expect(isSeatThrowKind('tomato')).toBe(false)
    for (const kind of ['confetti', 'paper-plane', 'paper-ball'] as const) {
      expect(isSeatThrowKind(kind)).toBe(true)
    }
  })

  it('limits how often one person can be the target', () => {
    expect(MAX_SEAT_THROWS_PER_TARGET_PER_MINUTE).toBe(6)
  })
})

describe('sendThrowPayloadSchema', () => {
  it('accepts a throw at the table, not named by default', () => {
    const parsed = sendThrowPayloadSchema.parse({ kind: 'tomato', aim: { type: THROW_AIM.table } })
    expect(parsed).toEqual({ kind: 'tomato', aim: { type: 'table' }, named: false })
  })

  it('accepts a throw at a seat', () => {
    const parsed = sendThrowPayloadSchema.parse({
      kind: 'confetti',
      aim: { type: THROW_AIM.seat, participantId: 'p-2' },
      named: true,
    })
    expect(parsed).toEqual({
      kind: 'confetti',
      aim: { type: 'seat', participantId: 'p-2' },
      named: true,
    })
  })

  it.each([
    ['an unknown item', { kind: 'anvil', aim: { type: 'table' } }],
    ['an unknown aim', { kind: 'confetti', aim: { type: 'sky' } }],
    ['a seat without a participant', { kind: 'confetti', aim: { type: 'seat' } }],
    [
      'a seat with an empty participant',
      { kind: 'confetti', aim: { type: 'seat', participantId: '' } },
    ],
    ['a missing aim', { kind: 'confetti' }],
  ])('rejects %s', (_label, payload) => {
    expect(sendThrowPayloadSchema.safeParse(payload).success).toBe(false)
  })

  it('strips anything that could say who threw or where from', () => {
    const parsed = sendThrowPayloadSchema.parse({
      kind: 'paper-plane',
      aim: { type: 'table', from: { x: 0.1, y: 0.2 } },
      from: { x: 0.5, y: 1 },
      to: { x: 0.2, y: 0.2 },
      senderId: 'p-1',
    })
    expect(parsed).toEqual({ kind: 'paper-plane', aim: { type: 'table' }, named: false })
  })
})

describe('setThrowsEnabledPayloadSchema', () => {
  it('takes only a boolean', () => {
    expect(setThrowsEnabledPayloadSchema.parse({ enabled: false })).toEqual({ enabled: false })
    expect(setThrowsEnabledPayloadSchema.safeParse({ enabled: 'no' }).success).toBe(false)
    expect(setThrowsEnabledPayloadSchema.safeParse({}).success).toBe(false)
  })
})
