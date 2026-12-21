const STORAGE_KEY = 'sprintkit:table3d'
const ENABLED_VALUE = 'enabled'
const DISABLED_VALUE = 'disabled'

export function readStoredTable3dChoice(storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return storage?.getItem(STORAGE_KEY) === ENABLED_VALUE
  } catch {
    return false
  }
}

export function writeStoredTable3dChoice(
  storage: Pick<Storage, 'setItem'> | null,
  enabled: boolean,
): void {
  try {
    storage?.setItem(STORAGE_KEY, enabled ? ENABLED_VALUE : DISABLED_VALUE)
  } catch {
    // The choice only lasts for this visit when storage is unavailable.
  }
}
