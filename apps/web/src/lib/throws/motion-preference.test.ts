import { describe, expect, it } from 'vitest'
import { decideThrowPlayback, readThrowMute, writeThrowMute } from './motion-preference.ts'

describe('decideThrowPlayback', () => {
  it('plays nothing when muted', () => {
    expect(
      decideThrowPlayback({
        muted: true,
        prefersReducedMotion: false,
        unmutedUnderReducedMotion: false,
      }),
    ).toBe('none')
  })

  it('plays nothing under reduced motion unless the person unmuted on purpose', () => {
    expect(
      decideThrowPlayback({
        muted: false,
        prefersReducedMotion: true,
        unmutedUnderReducedMotion: false,
      }),
    ).toBe('none')
  })

  it('only fades under reduced motion when the person unmuted on purpose', () => {
    expect(
      decideThrowPlayback({
        muted: false,
        prefersReducedMotion: true,
        unmutedUnderReducedMotion: true,
      }),
    ).toBe('fade')
  })

  it('plays the full animation otherwise', () => {
    expect(
      decideThrowPlayback({
        muted: false,
        prefersReducedMotion: false,
        unmutedUnderReducedMotion: false,
      }),
    ).toBe('full')
  })
})

describe('decideThrowPlayback without calm mode', () => {
  const current = [
    {
      muted: true,
      prefersReducedMotion: false,
      unmutedUnderReducedMotion: false,
      expected: 'none',
    },
    { muted: true, prefersReducedMotion: false, unmutedUnderReducedMotion: true, expected: 'none' },
    { muted: true, prefersReducedMotion: true, unmutedUnderReducedMotion: false, expected: 'none' },
    { muted: true, prefersReducedMotion: true, unmutedUnderReducedMotion: true, expected: 'none' },
    {
      muted: false,
      prefersReducedMotion: false,
      unmutedUnderReducedMotion: false,
      expected: 'full',
    },
    {
      muted: false,
      prefersReducedMotion: false,
      unmutedUnderReducedMotion: true,
      expected: 'full',
    },
    {
      muted: false,
      prefersReducedMotion: true,
      unmutedUnderReducedMotion: false,
      expected: 'none',
    },
    { muted: false, prefersReducedMotion: true, unmutedUnderReducedMotion: true, expected: 'fade' },
  ] as const

  it.each(current)('keeps today’s answer: %o', ({ expected, ...input }) => {
    expect(decideThrowPlayback(input)).toBe(expected)
    expect(decideThrowPlayback({ ...input, calm: false })).toBe(expected)
  })
})

describe('decideThrowPlayback in calm mode', () => {
  it('fades instead of flying when the person has not muted', () => {
    expect(
      decideThrowPlayback({
        muted: false,
        prefersReducedMotion: false,
        unmutedUnderReducedMotion: false,
        calm: true,
      }),
    ).toBe('fade')
  })

  it('still plays nothing when muted', () => {
    expect(
      decideThrowPlayback({
        muted: true,
        prefersReducedMotion: false,
        unmutedUnderReducedMotion: false,
        calm: true,
      }),
    ).toBe('none')
  })

  it('keeps the reduced-motion rule: nothing until the person unmuted on purpose, then a fade', () => {
    const base = { muted: false, prefersReducedMotion: true, calm: true }
    expect(decideThrowPlayback({ ...base, unmutedUnderReducedMotion: false })).toBe('none')
    expect(decideThrowPlayback({ ...base, unmutedUnderReducedMotion: true })).toBe('fade')
  })
})

function storageWith(value: string | null) {
  return { getItem: () => value }
}

describe('readThrowMute', () => {
  it('is unmuted by default, and muted by default under reduced motion', () => {
    expect(readThrowMute(storageWith(null), false)).toEqual({
      muted: false,
      unmutedUnderReducedMotion: false,
    })
    expect(readThrowMute(storageWith(null), true)).toEqual({
      muted: true,
      unmutedUnderReducedMotion: false,
    })
  })

  it('remembers an explicit choice', () => {
    expect(readThrowMute(storageWith('muted'), false).muted).toBe(true)
    expect(readThrowMute(storageWith('unmuted'), false).muted).toBe(false)
  })

  it('marks an explicit unmute under reduced motion', () => {
    expect(readThrowMute(storageWith('unmuted'), true)).toEqual({
      muted: false,
      unmutedUnderReducedMotion: true,
    })
  })

  it('falls back to the defaults when storage throws or is missing', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
    }
    expect(readThrowMute(broken, true).muted).toBe(true)
    expect(readThrowMute(broken, false).muted).toBe(false)
    expect(readThrowMute(null, true).muted).toBe(true)
  })

  it('ignores an unexpected stored value', () => {
    expect(readThrowMute(storageWith('banana'), false).muted).toBe(false)
  })
})

describe('writeThrowMute', () => {
  it('stores the choice', () => {
    const written: Array<[string, string]> = []
    writeThrowMute({ setItem: (key, value) => written.push([key, value]) }, true)
    expect(written).toEqual([['sprintkit:retro-throws', 'muted']])
  })

  it('does not throw when storage is missing or blocked', () => {
    expect(() => writeThrowMute(null, true)).not.toThrow()
    expect(() =>
      writeThrowMute(
        {
          setItem: () => {
            throw new Error('blocked')
          },
        },
        false,
      ),
    ).not.toThrow()
  })
})
