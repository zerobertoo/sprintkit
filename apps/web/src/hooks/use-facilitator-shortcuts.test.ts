import { describe, expect, it } from 'vitest'
import { facilitatorShortcutFor } from './use-facilitator-shortcuts.ts'

describe('facilitatorShortcutFor', () => {
  it('reveals with R while voting once somebody voted', () => {
    expect(facilitatorShortcutFor('r', 'voting', true)).toBe('reveal')
    expect(facilitatorShortcutFor('R', 'voting', true)).toBe('reveal')
  })

  it('does not reveal when nobody voted', () => {
    expect(facilitatorShortcutFor('r', 'voting', false)).toBeUndefined()
  })

  it('starts a new round with N after the reveal only', () => {
    expect(facilitatorShortcutFor('n', 'revealed', true)).toBe('reset')
    expect(facilitatorShortcutFor('n', 'voting', true)).toBeUndefined()
  })

  it('lets the facilitator discard the round during the reveal countdown', () => {
    expect(facilitatorShortcutFor('n', 'revealing', true)).toBe('reset')
    expect(facilitatorShortcutFor('r', 'revealing', true)).toBeUndefined()
  })

  it('ignores R after the reveal and other keys', () => {
    expect(facilitatorShortcutFor('r', 'revealed', true)).toBeUndefined()
    expect(facilitatorShortcutFor('x', 'voting', true)).toBeUndefined()
  })
})
