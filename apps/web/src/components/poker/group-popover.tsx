import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { sideMargins } from '../../lib/side-margins.ts'

const VIEWPORT_MARGIN = 8
const TRIGGER_GAP = 6
const NAVIGABLE = 'button:not(:disabled), input:not(:disabled)'

interface GroupPopoverProps {
  triggerLabel: ReactNode
  triggerClassName?: string
  triggerId?: string
  triggerAriaLabel?: string
  panelLabel: string
  panelClassName?: string
  initialFocusSelector?: string
  // Runs on a click that would open the panel; returning false keeps it closed (the action was handled directly).
  onBeforeOpen?: () => boolean
  // False when a click does its action directly, so the trigger does not announce a panel that never opens.
  opensPanel?: boolean
  // Pass both to keep the panel open across a remount of the popover.
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: (close: () => void, setDirty: (dirty: boolean) => void) => ReactNode
}

// An outside press leaves the panel open while the content reports unsaved changes, so a stray tap never discards a draft.
export function GroupPopover({
  triggerLabel,
  triggerClassName = '',
  triggerId,
  triggerAriaLabel,
  panelLabel,
  panelClassName = 'w-72',
  initialFocusSelector,
  onBeforeOpen,
  opensPanel = true,
  open: controlledOpen,
  onOpenChange,
  children,
}: GroupPopoverProps) {
  const [ownOpen, setOwnOpen] = useState(false)
  const open = controlledOpen ?? ownOpen
  const setOpen = onOpenChange ?? setOwnOpen
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  const close = useCallback(() => {
    if (panelRef.current?.contains(document.activeElement)) triggerRef.current?.focus()
    setOpen(false)
    // Here and not on open: a remounted panel reports its unsaved changes before this effect would run.
    dirtyRef.current = false
  }, [setOpen])

  const dirtyRef = useRef(false)
  const setDirty = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty
  }, [])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node
      const inside = containerRef.current?.contains(target) || panelRef.current?.contains(target)
      if (!inside && !dirtyRef.current) close()
    }
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, close])

  const place = useCallback(() => {
    if (!triggerRef.current || !panelRef.current) return
    const trigger = triggerRef.current.getBoundingClientRect()
    const panel = panelRef.current.getBoundingClientRect()
    const margins = sideMargins(VIEWPORT_MARGIN)
    const maxLeft = window.innerWidth - panel.width - margins.right
    const left = Math.max(margins.left, Math.min(trigger.left, maxLeft))
    const below = trigger.bottom + TRIGGER_GAP
    const fitsBelow = below + panel.height <= window.innerHeight - VIEWPORT_MARGIN
    const wanted = fitsBelow ? below : trigger.top - TRIGGER_GAP - panel.height
    const lowest = window.innerHeight - panel.height - VIEWPORT_MARGIN
    setPosition({ top: Math.max(VIEWPORT_MARGIN, Math.min(wanted, lowest)), left })
  }, [])

  // Re-measured when the panel grows (more rows, an error line) or the window changes, so it never ends off screen.
  useLayoutEffect(() => {
    if (!open || !panelRef.current) return
    place()
    const observer = new ResizeObserver(place)
    observer.observe(panelRef.current)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [open, place])

  useEffect(() => {
    if (!open) return
    const target = initialFocusSelector
      ? panelRef.current?.querySelector<HTMLElement>(initialFocusSelector)
      : null
    ;(target ?? panelRef.current?.querySelector<HTMLElement>(NAVIGABLE))?.focus()
  }, [open, initialFocusSelector])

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
    // Escape from the trigger or the portaled panel closes only this popover, not what holds it.
    // biome-ignore lint/a11y/noStaticElementInteractions: it only catches the key of its own controls
    <div
      ref={containerRef}
      className="relative inline-flex"
      onKeyDown={(event) => {
        if (!open || event.key !== 'Escape') return
        event.preventDefault()
        close()
      }}
    >
      <button
        ref={triggerRef}
        id={triggerId}
        aria-label={triggerAriaLabel}
        type="button"
        aria-expanded={opensPanel ? open : undefined}
        aria-haspopup={opensPanel ? 'dialog' : undefined}
        aria-controls={open ? panelId : undefined}
        onClick={() => {
          if (open) {
            if (!dirtyRef.current) close()
          } else if (onBeforeOpen?.() !== false) setOpen(true)
        }}
        className={`inline-flex min-h-9 pointer-coarse:min-h-11 cursor-pointer items-center gap-2 rounded-md px-3 text-sm font-medium text-foreground hover:bg-accent ${triggerClassName}`}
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
            className={`fixed z-50 max-w-[calc(100vw-1rem)] rounded-lg border border-border bg-surface p-2 text-foreground shadow-card max-h-[calc(100svh-1rem)] overflow-y-auto ${panelClassName}`}
          >
            {children(close, setDirty)}
          </div>,
          document.body,
        )}
    </div>
  )
}
