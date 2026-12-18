const STORAGE_KEY = 'sprintkit:sound-muted'
// Key of the mute that existed only for the timer; whoever muted there stays muted.
const LEGACY_TIMER_KEY = 'sprintkit:timer-muted'
const MUTED = '1'
const UNMUTED = '0'

export function readSoundMuted(storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    const saved = storage?.getItem(STORAGE_KEY) ?? storage?.getItem(LEGACY_TIMER_KEY)
    return saved === MUTED
  } catch {
    return false
  }
}

export function writeSoundMuted(storage: Pick<Storage, 'setItem'> | null, muted: boolean): void {
  try {
    storage?.setItem(STORAGE_KEY, muted ? MUTED : UNMUTED)
  } catch {
    // The choice only lasts for this visit when storage is unavailable.
  }
}
