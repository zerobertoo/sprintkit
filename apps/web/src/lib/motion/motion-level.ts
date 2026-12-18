export type MotionLevel = 'full' | 'calm'

const STORAGE_KEY = 'sprintkit:motion'

// A stored choice wins over the system, so someone who opted into full motion keeps it.
export function resolveMotionLevel(
  stored: MotionLevel | null,
  systemReduced: boolean,
): MotionLevel {
  if (stored) return stored
  return systemReduced ? 'calm' : 'full'
}

export function readStoredMotionChoice(
  storage: Pick<Storage, 'getItem'> | null,
): MotionLevel | null {
  try {
    const saved = storage?.getItem(STORAGE_KEY)
    return saved === 'full' || saved === 'calm' ? saved : null
  } catch {
    return null
  }
}

export function writeStoredMotionChoice(
  storage: Pick<Storage, 'setItem'> | null,
  level: MotionLevel,
): void {
  try {
    storage?.setItem(STORAGE_KEY, level)
  } catch {
    // The choice only lasts for this visit when storage is unavailable.
  }
}
