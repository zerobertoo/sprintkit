import { describe, expect, it } from 'vitest'
import { readSoundMuted, writeSoundMuted } from './sound-preference.ts'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

describe('sound mute preference', () => {
  it('starts unmuted and remembers the choice', () => {
    const storage = memoryStorage()
    expect(readSoundMuted(storage)).toBe(false)
    writeSoundMuted(storage, true)
    expect(readSoundMuted(storage)).toBe(true)
    writeSoundMuted(storage, false)
    expect(readSoundMuted(storage)).toBe(false)
  })

  it('keeps a person muted who muted the old timer sound', () => {
    expect(readSoundMuted(memoryStorage({ 'sprintkit:timer-muted': '1' }))).toBe(true)
  })

  it('lets the new choice win over the old timer mute', () => {
    const storage = memoryStorage({ 'sprintkit:timer-muted': '1', 'sprintkit:sound-muted': '0' })
    expect(readSoundMuted(storage)).toBe(false)
  })

  it('survives blocked storage', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(readSoundMuted(blocked)).toBe(false)
    expect(() => writeSoundMuted(blocked, true)).not.toThrow()
    expect(readSoundMuted(null)).toBe(false)
    expect(() => writeSoundMuted(null, true)).not.toThrow()
  })
})
