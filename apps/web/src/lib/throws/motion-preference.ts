const STORAGE_KEY = 'sprintkit:retro-throws'

export const THROW_PLAYBACK = { none: 'none', fade: 'fade', full: 'full' } as const
export type ThrowPlayback = (typeof THROW_PLAYBACK)[keyof typeof THROW_PLAYBACK]
export type VisibleThrowPlayback = Exclude<ThrowPlayback, typeof THROW_PLAYBACK.none>

export function showsThrows(playback: ThrowPlayback): playback is VisibleThrowPlayback {
  return playback !== THROW_PLAYBACK.none
}

export function decideThrowPlayback(input: {
  muted: boolean
  prefersReducedMotion: boolean
  unmutedUnderReducedMotion: boolean
}): ThrowPlayback {
  if (input.muted) return THROW_PLAYBACK.none
  if (!input.prefersReducedMotion) return THROW_PLAYBACK.full
  return input.unmutedUnderReducedMotion ? THROW_PLAYBACK.fade : THROW_PLAYBACK.none
}

// With no saved choice, throws start muted for people who asked their system for less motion.
export function readThrowMute(
  storage: Pick<Storage, 'getItem'> | null,
  prefersReducedMotion: boolean,
): { muted: boolean; unmutedUnderReducedMotion: boolean } {
  let saved: string | null = null
  try {
    saved = storage?.getItem(STORAGE_KEY) ?? null
  } catch {
    saved = null
  }
  if (saved === 'muted') return { muted: true, unmutedUnderReducedMotion: false }
  if (saved === 'unmuted') {
    return { muted: false, unmutedUnderReducedMotion: prefersReducedMotion }
  }
  return { muted: prefersReducedMotion, unmutedUnderReducedMotion: false }
}

export function writeThrowMute(storage: Pick<Storage, 'setItem'> | null, muted: boolean): void {
  try {
    storage?.setItem(STORAGE_KEY, muted ? 'muted' : 'unmuted')
  } catch {
    // The choice only lasts for this visit when storage is unavailable.
  }
}
