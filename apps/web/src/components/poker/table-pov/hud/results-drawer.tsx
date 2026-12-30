import { hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'
import { ChartBar } from 'lucide-react'
import { type KeyboardEvent, useId, useRef, useState } from 'react'
import { useCopy } from '../../../../hooks/use-copy.ts'
import { Button } from '../../../ui/button.tsx'
import { ResultDistribution } from '../../results-panel.tsx'

export function ResultsDrawer({
  view,
  revealed,
  compact,
}: {
  view: PokerRoomView
  revealed: boolean
  // Beside the average and the median there is only room for a short label.
  compact: boolean
}) {
  const copy = useCopy()
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const shown = revealed && hasPhase(view, PHASE.revealed) ? view : null
  if (!shown) return null

  function handleKeyDown(event: KeyboardEvent) {
    // A popover inside the drawer closes itself first.
    if (event.key !== 'Escape' || event.defaultPrevented) return
    setOpen(false)
    trigger.current?.focus()
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape from anywhere inside closes the drawer
    <div onKeyDown={handleKeyDown}>
      <Button
        ref={trigger}
        variant="outline"
        className={`h-11 rounded-2xl bg-surface ${compact ? '' : 'w-full'}`}
        // The name has to start with the words on the button, for voice control.
        aria-label={
          compact ? `${copy.results.distributionShort}: ${copy.results.distribution}` : undefined
        }
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <ChartBar className="size-4" aria-hidden="true" />
        {compact ? copy.results.distributionShort : copy.results.distribution}
      </Button>
      {open && (
        <div
          id={id}
          data-results-drawer
          className="absolute top-full right-0 z-[45] mt-1 flex max-h-[calc(var(--stage-height)-14rem)] overflow-y-auto w-[20rem] max-w-[calc(100vw-2rem)] cursor-default flex-col gap-3 rounded-2xl border border-border bg-surface p-3 text-left text-foreground shadow-small-card"
        >
          <ResultDistribution view={shown} />
        </div>
      )}
    </div>
  )
}
