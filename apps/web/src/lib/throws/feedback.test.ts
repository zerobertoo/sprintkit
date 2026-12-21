import type { RetroThrownEvent } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { idsToReleaseWhenSilenced, throwFailureNotice } from './feedback.ts'

const thrown = (id: string): RetroThrownEvent => ({
  id,
  kind: 'tomato',
  from: { x: 0.1, y: 0.1 },
  to: { x: 0.9, y: 0.9 },
  authorName: null,
})

describe('throwFailureNotice', () => {
  it('asks the person to slow down when the server rate limits the throw', () => {
    expect(throwFailureNotice('RATE_LIMITED')).toBe('tooFast')
  })

  it('says nothing for FORBIDDEN, because the switched-off state is shown on its own', () => {
    expect(throwFailureNotice('FORBIDDEN')).toBeNull()
  })

  it('gives a generic notice for network and other failures instead of staying silent', () => {
    expect(throwFailureNotice('NETWORK')).toBe('failed')
    expect(throwFailureNotice('INVALID_PAYLOAD')).toBe('failed')
    expect(throwFailureNotice('WRONG_MODE')).toBe('failed')
  })
})

describe('idsToReleaseWhenSilenced', () => {
  const playing = [thrown('a'), thrown('b')]

  it('releases every animation in flight once playback is off, so none restarts on unmute', () => {
    expect(idsToReleaseWhenSilenced(playing, 'none')).toEqual(['a', 'b'])
  })

  it('keeps them while playback is on', () => {
    expect(idsToReleaseWhenSilenced(playing, 'full')).toEqual([])
    expect(idsToReleaseWhenSilenced(playing, 'fade')).toEqual([])
  })
})
