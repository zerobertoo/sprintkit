import type { BaseParticipantView } from '@sprintkit/shared'

export type PresenceKind = 'joined' | 'returned' | 'disconnected' | 'removed'

export interface PresenceChange {
  id: string
  name: string
  kind: PresenceKind
}

interface PresenceKindTraits {
  isArrival: boolean
  retroWording: 'joined' | 'left'
  arrivalWording: 'joined' | 'returned' | null
  dropsConnection: boolean
  restoresConnection: boolean
}

export const PRESENCE_KIND_TRAITS: Record<PresenceKind, PresenceKindTraits> = {
  joined: {
    isArrival: true,
    retroWording: 'joined',
    arrivalWording: 'joined',
    dropsConnection: false,
    restoresConnection: false,
  },
  returned: {
    isArrival: true,
    retroWording: 'joined',
    arrivalWording: 'returned',
    dropsConnection: false,
    restoresConnection: true,
  },
  disconnected: {
    isArrival: false,
    retroWording: 'left',
    arrivalWording: null,
    dropsConnection: true,
    restoresConnection: false,
  },
  removed: {
    isArrival: false,
    retroWording: 'left',
    arrivalWording: null,
    dropsConnection: false,
    restoresConnection: false,
  },
}

export const ALL_PRESENCE_KINDS = Object.keys(PRESENCE_KIND_TRAITS) as PresenceKind[]
// The poker table announces only arrivals: a flaky connection must not spam it, and nobody is named when removed.
export const ARRIVAL_PRESENCE_KINDS = ALL_PRESENCE_KINDS.filter(
  (kind) => PRESENCE_KIND_TRAITS[kind].isArrival,
)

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
    // Already announced as disconnected: pruning them later is not news.
    if (person.connected) changes.push({ id: person.id, name: person.name, kind: 'removed' })
  }

  return changes
}

export const BLIP_MS = 5000

// Drops "returned" after a short blip, so a flaky network does not repeat it. Mutates `droppedAt`.
export function settleReturns(
  changes: readonly PresenceChange[],
  droppedAt: Map<string, number>,
  now: number,
  blipMs: number = BLIP_MS,
): PresenceChange[] {
  return changes.filter((change) => {
    const traits = PRESENCE_KIND_TRAITS[change.kind]
    if (traits.dropsConnection) droppedAt.set(change.id, now)
    if (!traits.restoresConnection) return true
    const since = droppedAt.get(change.id)
    droppedAt.delete(change.id)
    return since === undefined || now - since >= blipMs
  })
}

export function announcementOf(
  changes: readonly PresenceChange[],
  announced: readonly PresenceKind[],
): PresenceChange | null {
  return changes.filter(({ kind }) => announced.includes(kind)).at(-1) ?? null
}
