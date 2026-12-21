import { Box, Square } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useTable3d } from '../../hooks/use-table3d.ts'
import { useTable3dStore } from '../../stores/table3d-store.ts'
import { Button } from './button.tsx'

// The icon changes with the state, so it never rests on color alone. The reason is visible text only
// where the header has room; below that it rides on the label and title, so the header keeps its height.
export function Table3dToggle({ seatCount }: { seatCount: number }) {
  const copy = useCopy()
  const { available, reason } = useTable3d(seatCount)
  const enabled = useTable3dStore((state) => state.enabled)
  const setEnabled = useTable3dStore((state) => state.setEnabled)
  const reasonText = reason ? copy.table3d.unavailable[reason] : null
  const label = reasonText ?? (enabled ? copy.table3d.on : copy.table3d.off)

  return (
    <Button
      variant="outline"
      className="rounded-full max-[1279px]:size-11 max-[1279px]:px-0"
      aria-label={label}
      aria-pressed={enabled}
      title={label}
      disabled={!available}
      onClick={() => setEnabled(!enabled)}
    >
      {enabled ? (
        <Square className="size-4" aria-hidden="true" />
      ) : (
        <Box className="size-4" aria-hidden="true" />
      )}
      {reasonText && (
        <span className="hidden whitespace-nowrap min-[1280px]:inline">{reasonText}</span>
      )}
    </Button>
  )
}
