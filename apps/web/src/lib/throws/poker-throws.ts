import { THROW_AIM, type ThrowThrownEvent } from '@sprintkit/shared'

/** Only a throw that lands on the viewer is worth a screen-reader line. */
export function landsOnViewer(event: ThrowThrownEvent, viewerId: string): boolean {
  return event.aim.type === THROW_AIM.seat && event.aim.participantId === viewerId
}
