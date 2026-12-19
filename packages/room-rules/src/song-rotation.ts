export interface SongRotation {
  roster: string[]
  // Names that already chose in the current cycle.
  chosenThisCycle: string[]
  lastChooser: string | null
}

export type RotationError = 'EMPTY_ROSTER' | 'UNKNOWN_NAME' | 'DUPLICATE_NAME' | 'INVALID_NAME'

export type RotationResult =
  { ok: true; rotation: SongRotation; chooser: string } | { ok: false; error: RotationError }

export const MAX_ROSTER_SIZE = 50
export const MAX_ROSTER_NAME_LENGTH = 40

export function createRotation(): SongRotation {
  return { roster: [], chosenThisCycle: [], lastChooser: null }
}

function sameName(left: string, right: string): boolean {
  return left.toLocaleLowerCase() === right.toLocaleLowerCase()
}

export function addRosterName(
  rotation: SongRotation,
  rawName: string,
): { ok: true; rotation: SongRotation } | { ok: false; error: RotationError } {
  const name = rawName.trim()
  if (!name || name.length > MAX_ROSTER_NAME_LENGTH || rotation.roster.length >= MAX_ROSTER_SIZE) {
    return { ok: false, error: 'INVALID_NAME' }
  }
  if (rotation.roster.some((existing) => sameName(existing, name))) {
    return { ok: false, error: 'DUPLICATE_NAME' }
  }
  return { ok: true, rotation: { ...rotation, roster: [...rotation.roster, name] } }
}

export function removeRosterName(rotation: SongRotation, name: string): SongRotation {
  const keep = (existing: string) => !sameName(existing, name)
  return {
    roster: rotation.roster.filter(keep),
    chosenThisCycle: rotation.chosenThisCycle.filter(keep),
    lastChooser:
      rotation.lastChooser !== null && sameName(rotation.lastChooser, name)
        ? null
        : rotation.lastChooser,
  }
}

// Closes the cycle once everyone has chosen, so the next draw starts a new one.
function normalizeCycle(rotation: SongRotation): SongRotation {
  const everyoneChose =
    rotation.roster.length > 0 &&
    rotation.roster.every((name) =>
      rotation.chosenThisCycle.some((chosen) => sameName(chosen, name)),
    )
  return everyoneChose ? { ...rotation, chosenThisCycle: [] } : rotation
}

function registerChoice(rotation: SongRotation, chooser: string): SongRotation {
  return {
    ...rotation,
    chosenThisCycle: [...rotation.chosenThisCycle, chooser],
    lastChooser: chooser,
  }
}

/**
 * Draws who picks the next song. Nobody repeats inside a cycle; the person who closed
 * the previous cycle cannot open the next one (unless they are the only name left).
 *
 * @param random returns a number in [0, 1), injectable for tests.
 */
export function drawNextChooser(
  rotation: SongRotation,
  random: () => number = Math.random,
): RotationResult {
  if (rotation.roster.length === 0) return { ok: false, error: 'EMPTY_ROSTER' }
  const current = normalizeCycle(rotation)
  const isNewCycle = current.chosenThisCycle.length === 0
  let candidates = current.roster.filter(
    (name) => !current.chosenThisCycle.some((chosen) => sameName(chosen, name)),
  )
  if (isNewCycle && current.lastChooser !== null && candidates.length > 1) {
    const previous = current.lastChooser
    candidates = candidates.filter((name) => !sameName(name, previous))
  }
  const chooser = candidates[Math.floor(random() * candidates.length)] as string
  return { ok: true, chooser, rotation: normalizeCycle(registerChoice(current, chooser)) }
}

// The facilitator may pick someone by hand; that still counts for the cycle.
export function chooseChooserManually(rotation: SongRotation, name: string): RotationResult {
  const match = rotation.roster.find((existing) => sameName(existing, name))
  if (!match) return { ok: false, error: 'UNKNOWN_NAME' }
  const current = normalizeCycle(rotation)
  if (current.chosenThisCycle.some((chosen) => sameName(chosen, match))) {
    return { ok: true, chooser: match, rotation: { ...current, lastChooser: match } }
  }
  return { ok: true, chooser: match, rotation: normalizeCycle(registerChoice(current, match)) }
}
