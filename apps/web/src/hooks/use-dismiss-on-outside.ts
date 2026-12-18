import { type RefObject, useEffect } from 'react'

/** Closes a popover on Escape or on a press anywhere outside the elements that hold it. */
export function useDismissOnOutside(
  open: boolean,
  onDismiss: () => void,
  containerRef: RefObject<HTMLElement | null> | readonly RefObject<HTMLElement | null>[],
) {
  useEffect(() => {
    if (!open) return
    const containers = Array.isArray(containerRef) ? containerRef : [containerRef]
    function onPointerDown(event: PointerEvent) {
      const inside = containers.some((container) =>
        container.current?.contains(event.target as Node),
      )
      if (!inside) onDismiss()
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onDismiss()
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onDismiss, containerRef])
}
