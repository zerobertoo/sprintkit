import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useDismissOnOutside } from '../../hooks/use-dismiss-on-outside.ts'

const VIEWPORT_MARGIN = 8
const TRIGGER_GAP = 6
const NAVIGABLE = 'button:not(:disabled), input:not(:disabled)'

interface GroupPopoverProps {
  triggerLabel: ReactNode
  triggerAriaLabel?: string
  triggerClassName?: string
  panelLabel: string
  panelClassName?: string
  children: (close: () => void) => ReactNode
}

/**
 * A trigger with a floating panel for the group controls. The panel is clamped inside the screen,
 * Escape and an outside press close it, focus goes to the first control on open and back to the trigger on close,
 * and the arrow keys walk through the controls.
 */
export function GroupPopover({
  triggerLabel,
  triggerAriaLabel,
  triggerClassName = '',
  panelLabel,
  panelClassName = 'w-72',
  children,
}: GroupPopoverProps) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  const close = useCallback(() => {
    if (panelRef.current?.contains(document.activeElement)) triggerRef.current?.focus()
    setOpen(false)
  }, [])

  const insideRefs = useMemo(() => [containerRef, panelRef], [])
  useDismissOnOutside(open, close, insideRefs)

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !panelRef.current) return
    const trigger = triggerRef.current.getBoundingClientRect()
    const panel = panelRef.current.getBoundingClientRect()
    const maxLeft = window.innerWidth - panel.width - VIEWPORT_MARGIN
    const left = Math.max(VIEWPORT_MARGIN, Math.min(trigger.left, maxLeft))
    const below = trigger.bottom + TRIGGER_GAP
    const fitsBelow = below + panel.height <= window.innerHeight - VIEWPORT_MARGIN
    setPosition({
      top: fitsBelow ? below : Math.max(VIEWPORT_MARGIN, trigger.top - TRIGGER_GAP - panel.height),
      left,
    })
  }, [open])

  useEffect(() => {
    if (!open) return
    function dismiss() {
      setOpen(false)
    }
    window.addEventListener('resize', dismiss)
    return () => window.removeEventListener('resize', dismiss)
  }, [open])

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>(NAVIGABLE)?.focus()
  }, [open])

  function moveFocusWithArrows(event: KeyboardEvent) {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (step === 0 || !panelRef.current) return
    const items = [...panelRef.current.querySelectorAll<HTMLElement>(NAVIGABLE)]
    if (items.length === 0) return
    event.preventDefault()
    const current = items.indexOf(document.activeElement as HTMLElement)
    items[(current + step + items.length) % items.length]?.focus()
  }

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? panelId : undefined}
        aria-label={triggerAriaLabel}
        onClick={() => (open ? close() : setOpen(true))}
        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-3 text-[0.8125rem] font-medium text-foreground hover:bg-accent ${triggerClassName}`}
      >
        {triggerLabel}
      </button>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={panelLabel}
            onKeyDown={moveFocusWithArrows}
            style={{ top: position.top, left: position.left }}
            className={`fixed z-50 max-w-[calc(100vw-1rem)] rounded-lg border border-border bg-surface p-2 text-foreground shadow-card ${panelClassName}`}
          >
            {children(close)}
          </div>,
          document.body,
        )}
    </div>
  )
}
