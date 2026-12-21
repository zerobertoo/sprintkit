import { describe, expect, it } from 'vitest'
import { admitThrow, MAX_CONCURRENT_THROW_ANIMATIONS, releaseThrow } from './queue.ts'

describe('concurrent throw animations', () => {
  it('admits up to the cap and drops the next one', () => {
    let active: string[] = []
    for (let index = 0; index < MAX_CONCURRENT_THROW_ANIMATIONS; index += 1) {
      const outcome = admitThrow(active, `t${index}`)
      expect(outcome.admitted).toBe(true)
      active = outcome.active
    }
    const dropped = admitThrow(active, 'extra')
    expect(dropped.admitted).toBe(false)
    expect(dropped.active).toEqual(active)
  })

  it('admits again once an animation ends', () => {
    let active: string[] = []
    for (let index = 0; index < MAX_CONCURRENT_THROW_ANIMATIONS; index += 1) {
      active = admitThrow(active, `t${index}`).active
    }
    active = releaseThrow(active, 't0')
    expect(admitThrow(active, 'extra').admitted).toBe(true)
  })

  it('does not count the same event twice', () => {
    const first = admitThrow([], 'same')
    const second = admitThrow(first.active, 'same')
    expect(second.admitted).toBe(false)
    expect(second.active).toEqual(['same'])
  })

  it('the cap is six', () => {
    expect(MAX_CONCURRENT_THROW_ANIMATIONS).toBe(6)
  })
})
