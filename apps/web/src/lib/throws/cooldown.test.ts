import { describe, expect, it } from 'vitest'
import { throwCooldownRemainingMs } from './cooldown.ts'

describe('throwCooldownRemainingMs', () => {
  it('is zero before the first throw', () => {
    expect(throwCooldownRemainingMs(null, 5000)).toBe(0)
  })

  it('counts down from two seconds', () => {
    expect(throwCooldownRemainingMs(5000, 5000)).toBe(2000)
    expect(throwCooldownRemainingMs(5000, 6000)).toBe(1000)
  })

  it('is zero once the cooldown passed, and never negative', () => {
    expect(throwCooldownRemainingMs(5000, 7500)).toBe(0)
  })

  it('is zero if the clock went backwards instead of locking the control', () => {
    expect(throwCooldownRemainingMs(5000, 1000)).toBe(0)
  })
})
