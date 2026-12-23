import { useCopy } from '../../../hooks/use-copy.ts'
import { useMotionLevel } from '../../../hooks/use-motion-level.ts'

const CARD_DELAYS = ['0ms', '160ms', '320ms']

/**
 * Stands where the room will be until its first frame is up.
 *
 * @param leaving - the room is ready underneath, so fade away
 * @param onGone - the fade is over
 */
export function PovLoading({
  leaving = false,
  onGone,
}: {
  leaving?: boolean
  onGone?: () => void
}) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  return (
    <div
      role="status"
      data-pov-loading
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background transition-opacity duration-500 ${
        leaving ? 'pointer-events-none opacity-0' : 'cursor-progress'
      }`}
      onTransitionEnd={onGone}
    >
      <span aria-hidden="true" className="flex gap-2.5 pt-4">
        {CARD_DELAYS.map((delay) => (
          <span
            key={delay}
            className={`card-back relative h-16 w-11 rounded-md border shadow-small-card ${calm ? '' : 'card-dealing'}`}
            data-size="small"
            style={{ animationDelay: delay }}
          />
        ))}
      </span>
      <p className="m-0 text-[0.8125rem] text-muted-foreground">{copy.pov.loading}</p>
    </div>
  )
}
