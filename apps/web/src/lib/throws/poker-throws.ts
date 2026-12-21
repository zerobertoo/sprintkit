import { THROW_AIM, type ThrowThrownEvent } from '@sprintkit/shared'

export interface ThrowAnnouncement {
  kind: 'named' | 'to-you' | 'none'
  authorName?: string
}

export function describeThrowAnnouncement(
  event: ThrowThrownEvent,
  viewerId: string,
): ThrowAnnouncement {
  if (event.authorName) return { kind: 'named', authorName: event.authorName }
  if (event.aim.type === THROW_AIM.seat && event.aim.participantId === viewerId) {
    return { kind: 'to-you' }
  }
  return { kind: 'none' }
}
