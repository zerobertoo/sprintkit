import { describe, expect, it } from 'vitest'
import { readStoredTable3dChoice, writeStoredTable3dChoice } from './preference.ts'

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial))
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value)
    },
  }
}

const throwingStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('readStoredTable3dChoice', () => {
  it('is false when nothing is stored', () => {
    expect(readStoredTable3dChoice(memoryStorage())).toBe(false)
  })

  it('is false without storage', () => {
    expect(readStoredTable3dChoice(null)).toBe(false)
  })

  it('is false for a malformed value', () => {
    expect(readStoredTable3dChoice(memoryStorage({ 'sprintkit:table3d': 'yes' }))).toBe(false)
  })

  it('is false when storage throws', () => {
    expect(readStoredTable3dChoice(throwingStorage)).toBe(false)
  })

  it('is true only for the stored enabled value', () => {
    const storage = memoryStorage()
    writeStoredTable3dChoice(storage, true)
    expect(readStoredTable3dChoice(storage)).toBe(true)
    writeStoredTable3dChoice(storage, false)
    expect(readStoredTable3dChoice(storage)).toBe(false)
  })
})

describe('writeStoredTable3dChoice', () => {
  it('stores under the sprintkit key', () => {
    const storage = memoryStorage()
    writeStoredTable3dChoice(storage, true)
    expect(storage.items.has('sprintkit:table3d')).toBe(true)
  })

  it('does not throw when storage is missing or throws', () => {
    expect(() => writeStoredTable3dChoice(null, true)).not.toThrow()
    expect(() => writeStoredTable3dChoice(throwingStorage, true)).not.toThrow()
  })
})
