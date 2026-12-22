import { hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'
import { ChartBar } from 'lucide-react'
import { type KeyboardEvent, useId, useRef, useState } from 'react'
import { useCopy } from '../../../../hooks/use-copy.ts'
import { groupResultsSummaryOf } from '../../../../lib/group-results.ts'
import { Button } from '../../../ui/button.tsx'
import { GroupResults } from '../../group-results.tsx'
import { ResultDistribution } from '../../results-panel.tsx'

/** Distribution and group results, out of the way of the cards until asked for. */
export function ResultsDrawer({
  view,
  revealed,
  isFacilitator,
  onSetFinal,
}: {
  view: PokerRoomView
  revealed: boolean
  isFacilitator: boolean
  onSetFinal: (groupId: string, card: string) => void
}) {
  const copy = useCopy()
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const shown = revealed && hasPhase(view, PHASE.revealed) ? view : null
  if (!shown && !groupResultsSummaryOf(view)) return null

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
        className="bg-surface"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <ChartBar className="size-4" aria-hidden="true" />
        {shown ? copy.results.distribution : copy.groups.resultsTitle}
      </Button>
      {open && (
        <div
          id={id}
          data-results-drawer
          className="fixed top-24 right-4 z-[45] flex max-h-[calc(var(--stage-height)-7rem)] overflow-y-auto w-72 max-w-[calc(100vw-2rem)] cursor-default flex-col gap-3 rounded-md border border-border bg-surface p-3 text-left text-foreground shadow-small-card"
        >
          {shown && <ResultDistribution view={shown} />}
          <GroupResults view={view} isFacilitator={isFacilitator} onSetFinal={onSetFinal} />
        </div>
      )}
    </div>
  )
}
