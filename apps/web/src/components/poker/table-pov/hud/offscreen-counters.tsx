import type { ParticipantView } from '@sprintkit/shared'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { useCopy } from '../../../../hooks/use-copy.ts'
import type { OffscreenChannel } from '../../../../lib/table-pov/offscreen-channel.ts'
import { Button } from '../../../ui/button.tsx'
import { SignalBadge } from '../../signal-badge.tsx'

const SIDES = [
  { side: 'left', Icon: ChevronLeft, position: 'left-2' },
  { side: 'right', Icon: ChevronRight, position: 'right-2 flex-row-reverse' },
] as const

/** One button per side of the stage, for the people out of the frame there. */
export function OffscreenCounters({
  channel,
  colleagues,
  onLook,
}: {
  channel: OffscreenChannel
  colleagues: ParticipantView[]
  onLook: (side: 'left' | 'right') => void
}) {
  const copy = useCopy()
  const sides = useSyncExternalStore(channel.subscribe, channel.read)
  return SIDES.map(({ side, Icon, position }) => {
    const hidden = colleagues.filter(({ id }) => sides[side].includes(id))
    if (hidden.length === 0) return null
    // Somebody asking to be noticed must not go unseen for being out of the frame.
    const signal = hidden.find((participant) => participant.signal)?.signal
    const label = [copy.pov.offscreen[side](hidden.length), signal && copy.signals.badge[signal]]
      .filter(Boolean)
      .join('. ')
    return (
      <Button
        key={side}
        data-hud-block
        data-offscreen={side}
        variant="outline"
        className={`absolute top-1/2 -translate-y-1/2 gap-1 rounded-full bg-surface px-3 font-mono ${position}`}
        aria-label={label}
        title={label}
        onClick={() => onLook(side)}
      >
        <Icon className="size-4" aria-hidden="true" />
        {hidden.length}
        {signal && (
          <span className="relative size-5" aria-hidden="true">
            <SignalBadge signal={signal} />
          </span>
        )}
      </Button>
    )
  })
}
