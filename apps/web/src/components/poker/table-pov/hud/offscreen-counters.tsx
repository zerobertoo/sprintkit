import type { ParticipantView } from '@sprintkit/shared'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useSyncExternalStore } from 'react'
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
  leftPanel,
  onLook,
}: {
  channel: OffscreenChannel
  colleagues: ParticipantView[]
  // On a wide stage the groups panel holds the left edge.
  leftPanel: boolean
  onLook: (side: 'left' | 'right') => void
}) {
  const copy = useCopy()
  const sides = useSyncExternalStore(channel.subscribe, channel.read)
  // A counter leaves once nobody is left on its side, and its focus would fall to the page.
  const keepFocus = useCallback((button: HTMLButtonElement | null) => {
    return () => {
      if (button && document.activeElement === button) {
        button.closest<HTMLElement>('[data-pov-stage]')?.focus()
      }
    }
  }, [])
  return SIDES.map(({ side, Icon, position }) => {
    const hidden = colleagues.filter(({ id }) => sides[side].includes(id))
    if (hidden.length === 0) return null
    // Somebody asking to be noticed must not go unseen for being out of the frame.
    const signals = [...new Set(hidden.flatMap((participant) => participant.signal ?? []))]
    const label = [
      copy.pov.offscreen[side](hidden.length),
      ...signals.map((signal) => copy.signals.badge[signal]),
    ].join('. ')
    return (
      <Button
        key={side}
        ref={keepFocus}
        data-hud-block
        data-offscreen={side}
        variant="outline"
        className={`absolute top-44 gap-1 rounded-full bg-surface px-3 font-mono ${position} ${side === 'left' && leftPanel ? '@min-[75rem]:left-68' : ''}`}
        aria-label={label}
        title={label}
        onClick={() => onLook(side)}
      >
        <Icon className="size-4" aria-hidden="true" />
        {hidden.length}
        {signals.map((signal) => (
          <span key={signal} className="relative size-5" aria-hidden="true">
            <SignalBadge signal={signal} />
          </span>
        ))}
      </Button>
    )
  })
}
