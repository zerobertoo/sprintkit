import type { PokerRoomView } from '@sprintkit/shared'
import { useCopy } from '../../hooks/use-copy.ts'
import type { useTableAnnouncements } from '../../hooks/use-table-announcements.ts'

export function TableAnnouncements({
  participants,
  reactions,
  moodAnnouncement,
}: Pick<PokerRoomView, 'participants'> &
  Pick<ReturnType<typeof useTableAnnouncements>, 'reactions' | 'moodAnnouncement'>) {
  const copy = useCopy()
  const reactorName = participants.find(({ id }) => id === reactions.latest?.participantId)?.name
  return (
    <>
      <p key={reactions.latest?.id} role="status" aria-live="polite" className="sr-only">
        {reactions.latest && reactorName
          ? copy.reactions.reacted(reactorName, copy.reactions.names[reactions.latest.kind])
          : ''}
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {moodAnnouncement}
      </p>
    </>
  )
}
