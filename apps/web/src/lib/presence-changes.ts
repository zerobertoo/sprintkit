import type { BaseParticipantView } from '@sprintkit/shared'

export type PresenceKind = 'joined' | 'returned' | 'disconnected' | 'removed'

export interface PresenceChange {
  id: string
  name: string
  kind: PresenceKind
}

// The poker table announces only arrivals: a flaky connection must not spam it, and nobody is named when removed.
export const ARRIVAL_PRESENCE_KINDS: readonly PresenceKind[] = ['joined', 'returned']
export const ALL_PRESENCE_KINDS: readonly PresenceKind[] = [
  'joined',
  'returned',
  'disconnected',
  'removed',
]

/**
 * Compares two consecutive participant lists and says who arrived, came back, dropped or was removed.
 *
 * @param previous - the list from the last view, or null for the first one (nothing is announced then)
 * @param current - the list from the new view
 * @param viewerId - the person looking, who is never announced to themselves
 */
export function presenceChanges(
  previous: readonly BaseParticipantView[] | null,
  current: readonly BaseParticipantView[],
  viewerId: string,
): PresenceChange[] {
  if (!previous) return []

  const before = new Map(previous.map((person) => [person.id, person.connected]))
  const changes: PresenceChange[] = []

  for (const person of current) {
    if (person.id === viewerId) continue
    const wasConnected = before.get(person.id)
    if (wasConnected === undefined) {
      if (person.connected) changes.push({ id: person.id, name: person.name, kind: 'joined' })
    } else if (person.connected && !wasConnected) {
      changes.push({ id: person.id, name: person.name, kind: 'returned' })
    } else if (!person.connected && wasConnected) {
      changes.push({ id: person.id, name: person.name, kind: 'disconnected' })
    }
  }

  const stillListed = new Set(current.map((person) => person.id))
  for (const person of previous) {
    if (person.id === viewerId || stillListed.has(person.id)) continue
    changes.push({ id: person.id, name: person.name, kind: 'removed' })
  }

  return changes
}

/** The last change of a kind the screen wants to announce, or null. */
export function announcementOf(
  changes: readonly PresenceChange[],
  announced: readonly PresenceKind[],
): PresenceChange | null {
  return changes.filter(({ kind }) => announced.includes(kind)).at(-1) ?? null
}
