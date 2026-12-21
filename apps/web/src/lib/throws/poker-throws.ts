import { THROW_AIM, type ThrowThrownEvent } from '@sprintkit/shared'

export const THROW_ANNOUNCEMENT = { named: 'named', toYou: 'to-you', none: 'none' } as const

export interface ThrowAnnouncement {
  kind: (typeof THROW_ANNOUNCEMENT)[keyof typeof THROW_ANNOUNCEMENT]
  authorName?: string
}

export function describeThrowAnnouncement(
  event: ThrowThrownEvent,
  viewerId: string,
): ThrowAnnouncement {
  if (event.authorName) return { kind: THROW_ANNOUNCEMENT.named, authorName: event.authorName }
  if (event.aim.type === THROW_AIM.seat && event.aim.participantId === viewerId) {
    return { kind: THROW_ANNOUNCEMENT.toYou }
  }
  return { kind: THROW_ANNOUNCEMENT.none }
}
