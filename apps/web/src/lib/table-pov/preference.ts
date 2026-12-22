// Temporary switch for the first-person table while it is built; removed when it replaces the 3D table.
const STORAGE_KEY = 'sprintkit:table-pov'

export function readStoredPovFlag(storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return storage?.getItem(STORAGE_KEY) === 'enabled'
  } catch {
    return false
  }
}
