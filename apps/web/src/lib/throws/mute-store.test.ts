import { describe, expect, it, vi } from 'vitest'
import { createThrowMuteStore } from './mute-store.ts'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

describe('createThrowMuteStore', () => {
  it('starts unmuted with no saved choice and no request for less motion', () => {
    const store = createThrowMuteStore({ storage: memoryStorage(), prefersReducedMotion: false })
    expect(store.getSnapshot().muted).toBe(false)
  })

  it('starts muted for someone who asked their system for less motion', () => {
    const store = createThrowMuteStore({ storage: memoryStorage(), prefersReducedMotion: true })
    expect(store.getSnapshot().muted).toBe(true)
  })

  it('tells every subscriber the new value as soon as it is toggled', () => {
    const store = createThrowMuteStore({ storage: memoryStorage(), prefersReducedMotion: false })
    const seen: boolean[] = []
    store.subscribe(() => seen.push(store.getSnapshot().muted))
    store.subscribe(() => seen.push(store.getSnapshot().muted))
    store.toggle()
    expect(seen).toEqual([true, true])
  })

  it('keeps the choice when storage is unavailable', () => {
    const store = createThrowMuteStore({ storage: null, prefersReducedMotion: false })
    store.toggle()
    expect(store.getSnapshot().muted).toBe(true)
  })

  it('saves the choice, and a new store starts from it', () => {
    const storage = memoryStorage()
    createThrowMuteStore({ storage, prefersReducedMotion: false }).toggle()
    expect(createThrowMuteStore({ storage, prefersReducedMotion: false }).getSnapshot().muted).toBe(
      true,
    )
  })

  it('hands out the same snapshot until something changes', () => {
    const store = createThrowMuteStore({ storage: null, prefersReducedMotion: false })
    const before = store.getSnapshot()
    expect(store.getSnapshot()).toBe(before)
    store.toggle()
    expect(store.getSnapshot()).not.toBe(before)
  })

  it('stops notifying a subscriber that left', () => {
    const store = createThrowMuteStore({ storage: null, prefersReducedMotion: false })
    const listener = vi.fn()
    store.subscribe(listener)()
    store.toggle()
    expect(listener).not.toHaveBeenCalled()
  })
})
