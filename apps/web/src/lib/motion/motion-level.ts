export const MOTION_LEVEL = { full: 'full', calm: 'calm' } as const
export type MotionLevel = (typeof MOTION_LEVEL)[keyof typeof MOTION_LEVEL]

const STORAGE_KEY = 'sprintkit:motion'
const MOTION_LEVELS: readonly MotionLevel[] = Object.values(MOTION_LEVEL)

export function isCalmMotion(level: MotionLevel): boolean {
  return level === MOTION_LEVEL.calm
}

// Motion's own setting follows the system by default, which would override a stored choice of full.
export function motionConfigSettingOf(level: MotionLevel): 'always' | 'never' {
  return isCalmMotion(level) ? 'always' : 'never'
}

function isMotionLevel(value: unknown): value is MotionLevel {
  return MOTION_LEVELS.includes(value as MotionLevel)
}

// A stored choice wins over the system, so someone who opted into full motion keeps it.
export function resolveMotionLevel(
  stored: MotionLevel | null,
  systemReduced: boolean,
): MotionLevel {
  if (stored) return stored
  return systemReduced ? MOTION_LEVEL.calm : MOTION_LEVEL.full
}

export function readStoredMotionChoice(
  storage: Pick<Storage, 'getItem'> | null,
): MotionLevel | null {
  try {
    const saved = storage?.getItem(STORAGE_KEY)
    return isMotionLevel(saved) ? saved : null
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
