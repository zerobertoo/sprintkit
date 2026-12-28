import { isSeatThrowKind } from '@sprintkit/shared'
import { useEffect } from 'react'
import { returnFocusToThrowTrigger } from '../../hooks/use-aim-throw.ts'
import { useCopy } from '../../hooks/use-copy.ts'
import { isAiming } from '../../lib/throws/aiming.ts'
import { useAimingStore } from '../../stores/aiming-store.ts'

// Floats just above the pinned deck (--deck-height), so aiming never changes the layout.
export function ThrowAimBar() {
  const copy = useCopy()
  const aiming = useAimingStore((state) => state.aiming)
  const notice = useAimingStore((state) => state.notice)
  const dispatch = useAimingStore((state) => state.dispatch)
  const aimingNow = isAiming(aiming)

  useEffect(() => {
    if (!aimingNow) return
    function cancelOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      dispatch({ type: 'cancel' })
      returnFocusToThrowTrigger()
    }
    document.addEventListener('keydown', cancelOnEscape)
    return () => document.removeEventListener('keydown', cancelOnEscape)
  }, [aimingNow, dispatch])

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[max(var(--deck-height,0px),env(safe-area-inset-bottom))] z-40 flex justify-center px-4 pb-2"
    >
      {isAiming(aiming) && (
        <div
          data-tag-avoid
          className="pointer-events-auto flex max-w-[var(--aim-bar-max-width,100%)] items-center gap-2 rounded-3xl border border-border bg-surface py-1 pr-1 pl-4 shadow-card"
        >
          <span className="text-[0.8125rem] leading-snug font-medium text-balance text-foreground">
            {notice ??
              (isSeatThrowKind(aiming.kind) ? copy.throws.aimHint : copy.throws.aimHintTomato)}
          </span>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'cancel' })
              returnFocusToThrowTrigger()
            }}
            className="min-h-9 shrink-0 cursor-pointer rounded-full px-3 text-[0.8125rem] font-medium text-primary hover:bg-accent"
          >
            {copy.throws.cancel}
          </button>
        </div>
      )}
    </div>
  )
}
