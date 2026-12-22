import { DRINK_KINDS } from '@sprintkit/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { drinkOf, loadDrink, saveDrink } from './drink.ts'

const SEEDS = Array.from({ length: 60 }, (_unused, index) => `seed-${index}`)

function fakeStorage(entries = new Map<string, string>()) {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  })
  return entries
}

afterEach(() => vi.unstubAllGlobals())

describe('drinkOf', () => {
  it('serves what the person picked', () => {
    expect(drinkOf({ avatarSeed: 'seed-1', drink: 'none' })).toBe('none')
  })

  it('draws every drink across the seeds, but never an empty spot', () => {
    const served = new Set(SEEDS.map((avatarSeed) => drinkOf({ avatarSeed })))
    expect(served).toEqual(new Set(DRINK_KINDS.filter((kind) => kind !== 'none')))
  })
})

describe('the remembered drink', () => {
  it('comes back on the next visit', () => {
    fakeStorage()
    saveDrink('mate')
    expect(loadDrink()).toBe('mate')
  })

  it('ignores what is no longer on the menu', () => {
    fakeStorage(new Map([['sprintkit:drink', 'lava']]))
    expect(loadDrink()).toBeNull()
  })

  it('does without storage', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(() => saveDrink('tea')).not.toThrow()
    expect(loadDrink()).toBeNull()
  })
})
