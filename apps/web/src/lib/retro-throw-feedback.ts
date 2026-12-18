import { ERROR_CODE, type ErrorCode, type RetroThrownEvent } from '@sprintkit/shared'
import { showsThrows, type ThrowPlayback } from './retro-motion-preference.ts'

export type ThrowFailureNotice = 'tooFast' | 'failed'

export type ThrowFailure = ErrorCode | 'NETWORK'

interface ThrowFailureTraits {
  notice: ThrowFailureNotice | null
  startsCooldown: boolean
}

const UNEXPECTED_FAILURE: ThrowFailureTraits = { notice: 'failed', startsCooldown: false }

// FORBIDDEN has no notice of its own: the tray already shows that throws are switched off, and it goes away when they are back on.
const THROW_FAILURE_TRAITS: Partial<Record<ThrowFailure, ThrowFailureTraits>> = {
  [ERROR_CODE.rateLimited]: { notice: 'tooFast', startsCooldown: true },
  [ERROR_CODE.forbidden]: { notice: null, startsCooldown: false },
}

export function throwFailureTraits(failure: ThrowFailure): ThrowFailureTraits {
  return Object.hasOwn(THROW_FAILURE_TRAITS, failure)
    ? (THROW_FAILURE_TRAITS[failure] ?? UNEXPECTED_FAILURE)
    : UNEXPECTED_FAILURE
}

export function throwFailureNotice(failure: ThrowFailure): ThrowFailureNotice | null {
  return throwFailureTraits(failure).notice
}

// Silencing drops the animations in flight for good; keeping them would replay old throws when the person unmutes.
export function idsToReleaseWhenSilenced(
  playing: readonly RetroThrownEvent[],
  playback: ThrowPlayback,
): string[] {
  return showsThrows(playback) ? [] : playing.map(({ id }) => id)
}
