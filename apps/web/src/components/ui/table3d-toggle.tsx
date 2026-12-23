import { Box, Square } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useNarrowScreen } from '../../hooks/use-narrow-screen.ts'
import { useTable3d } from '../../hooks/use-table3d.ts'
import { preloadPovStage } from '../../lib/table-pov/load-pov-stage.ts'
import { useTable3dStore } from '../../stores/table3d-store.ts'
import { Button } from './button.tsx'

// Phones never get the 3D table, so the control is not rendered there at all: a disabled button
// would only take header width. Any other reason rides on title and a described-by text, never on
// visible text, so the header does not shift when it appears.
export function Table3dToggle({ seatCount }: { seatCount: number }) {
  const copy = useCopy()
  const narrow = useNarrowScreen()
  const { available, reason } = useTable3d(seatCount)
  const enabled = useTable3dStore((state) => state.enabled)
  const setEnabled = useTable3dStore((state) => state.setEnabled)
  // The gate reports the hardest limit first, so a phone can show another reason; the screen decides here.
  if (narrow) return null
  const reasonText = reason ? copy.table3d.unavailable[reason] : null

  return (
    <>
      <Button
        variant="outline"
        size="icon"
        className="rounded-full"
        aria-label={copy.table3d.label}
        aria-pressed={enabled}
        aria-describedby={reasonText ? 'table3d-unavailable-reason' : undefined}
        title={reasonText ?? copy.table3d.label}
        disabled={!available}
        onClick={() => setEnabled(!enabled)}
        onPointerEnter={enabled ? undefined : preloadPovStage}
        onFocus={enabled ? undefined : preloadPovStage}
      >
        {enabled ? (
          <Square className="size-4" aria-hidden="true" />
        ) : (
          <Box className="size-4" aria-hidden="true" />
        )}
      </Button>
      {reasonText && (
        <span id="table3d-unavailable-reason" className="sr-only">
          {reasonText}
        </span>
      )}
    </>
  )
}
