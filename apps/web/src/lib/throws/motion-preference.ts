const STORAGE_KEY = 'sprintkit:retro-throws'

export const THROW_PLAYBACK = { none: 'none', fade: 'fade', full: 'full' } as const
export type ThrowPlayback = (typeof THROW_PLAYBACK)[keyof typeof THROW_PLAYBACK]
export type VisibleThrowPlayback = Exclude<ThrowPlayback, typeof THROW_PLAYBACK.none>

export function showsThrows(playback: ThrowPlayback): playback is VisibleThrowPlayback {
  return playback !== THROW_PLAYBACK.none
}

// The retro never passes `calm`, so its throws keep flying in calm mode.
export function decideThrowPlayback(input: {
  muted: boolean
  prefersReducedMotion: boolean
  unmutedUnderReducedMotion: boolean
  calm?: boolean
}): ThrowPlayback {
  if (input.muted) return THROW_PLAYBACK.none
  if (input.prefersReducedMotion) {
    return input.unmutedUnderReducedMotion ? THROW_PLAYBACK.fade : THROW_PLAYBACK.none
  }
  return input.calm ? THROW_PLAYBACK.fade : THROW_PLAYBACK.full
}

// With no saved choice, a system asking for less motion starts muted.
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
