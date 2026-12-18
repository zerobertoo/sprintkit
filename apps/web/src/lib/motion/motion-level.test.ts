import { describe, expect, it } from 'vitest'
import {
  MOTION_LEVEL,
  motionConfigSettingOf,
  readStoredMotionChoice,
  resolveMotionLevel,
  writeStoredMotionChoice,
} from './motion-level.ts'

describe('motionConfigSettingOf', () => {
  it('reduces every animation in calm, whatever the system says', () => {
    expect(motionConfigSettingOf(MOTION_LEVEL.calm)).toBe('always')
  })

  it('plays full motion even when the system asks for reduced motion', () => {
    expect(motionConfigSettingOf(MOTION_LEVEL.full)).toBe('never')
  })
})

describe('resolveMotionLevel', () => {
  it('lets a stored full choice beat a system that asks for reduced motion', () => {
    expect(resolveMotionLevel('full', true)).toBe('full')
  })

  it('lets a stored calm choice beat a system that does not ask for reduced motion', () => {
    expect(resolveMotionLevel('calm', false)).toBe('calm')
  })

  it('follows the system when nothing was chosen', () => {
    expect(resolveMotionLevel(null, true)).toBe('calm')
    expect(resolveMotionLevel(null, false)).toBe('full')
  })
})

describe('stored motion choice', () => {
  function fakeStorage(initial: Record<string, string> = {}) {
    const data = { ...initial }
    return {
      data,
      getItem: (key: string) => data[key] ?? null,
      setItem: (key: string, value: string) => {
        data[key] = value
      },
    }
  }

  it('reads back what was written', () => {
    const storage = fakeStorage()
    writeStoredMotionChoice(storage, 'calm')
    expect(readStoredMotionChoice(storage)).toBe('calm')
    writeStoredMotionChoice(storage, 'full')
    expect(readStoredMotionChoice(storage)).toBe('full')
  })

  it('treats a missing or unknown value as no choice', () => {
    expect(readStoredMotionChoice(fakeStorage())).toBeNull()
    expect(readStoredMotionChoice(fakeStorage({ 'sprintkit:motion': 'wild' }))).toBeNull()
    expect(readStoredMotionChoice(null)).toBeNull()
  })

  it('does not throw when the storage refuses to read or write', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(readStoredMotionChoice(broken)).toBeNull()
    expect(() => writeStoredMotionChoice(broken, 'calm')).not.toThrow()
  })
})
