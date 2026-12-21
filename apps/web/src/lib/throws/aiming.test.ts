import { describe, expect, it } from 'vitest'
import { type AimingState, aimTargets, availableKinds, nextAimingState } from './aiming.ts'

const idle: AimingState = { phase: 'idle' }

describe('nextAimingState', () => {
  it('starts aiming, anonymous, when an item is picked from idle', () => {
    expect(nextAimingState(idle, { type: 'pick', kind: 'confetti' })).toEqual({
      phase: 'aiming',
      kind: 'confetti',
      named: false,
    })
  })

  it('cancels when the same item is picked again', () => {
    const aiming = nextAimingState(idle, { type: 'pick', kind: 'confetti' })
    expect(nextAimingState(aiming, { type: 'pick', kind: 'confetti' })).toEqual(idle)
  })

  it('switches to another item without losing the chosen visibility', () => {
    const named = nextAimingState(nextAimingState(idle, { type: 'pick', kind: 'confetti' }), {
      type: 'toggleNamed',
    })
    expect(nextAimingState(named, { type: 'pick', kind: 'tomato' })).toEqual({
      phase: 'aiming',
      kind: 'tomato',
      named: true,
    })
  })

  it('returns to idle on cancel and after the throw', () => {
    const aiming = nextAimingState(idle, { type: 'pick', kind: 'paper-ball' })
    expect(nextAimingState(aiming, { type: 'cancel' })).toEqual(idle)
    expect(nextAimingState(aiming, { type: 'thrown' })).toEqual(idle)
  })

  it('flips the name switch while aiming and ignores it when idle', () => {
    const aiming = nextAimingState(idle, { type: 'pick', kind: 'paper-ball' })
    expect(nextAimingState(aiming, { type: 'toggleNamed' })).toMatchObject({ named: true })
    expect(nextAimingState(idle, { type: 'toggleNamed' })).toEqual(idle)
  })
})

describe('aimTargets', () => {
  it('lists the table first, then the seats in table order, without the viewer', () => {
    expect(aimTargets(['me', 'ana', 'bia'], 'me')).toEqual([
      { type: 'table' },
      { type: 'seat', participantId: 'ana' },
      { type: 'seat', participantId: 'bia' },
    ])
  })

  it('has only the table when the viewer sits alone', () => {
    expect(aimTargets(['me'], 'me')).toEqual([{ type: 'table' }])
  })
})

describe('availableKinds', () => {
  it('offers all four items at the table', () => {
    expect(availableKinds({ type: 'table' })).toHaveLength(4)
  })

  it('leaves the tomato out for a seat', () => {
    const kinds = availableKinds({ type: 'seat', participantId: 'ana' })
    expect(kinds).toHaveLength(3)
    expect(kinds).not.toContain('tomato')
  })
})
