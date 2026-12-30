import { Users, X } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { usePanelDisclosure } from '../../hooks/use-panel-disclosure.ts'
import { Button } from '../ui/button.tsx'

// Short enough to leave the felt and its step button in sight above it.
const AT_BOTTOM =
  'inset-x-0 bottom-0 mx-auto max-w-xl max-h-[max(14rem,calc(100svh-29rem))] rounded-t-2xl border-x border-t'
const AT_SIDE =
  'inset-y-0 right-0 w-[min(18rem,38vw)] rounded-l-2xl border-y border-l pr-[env(safe-area-inset-right)]'

// What a popover puts over the sheet is hit before it, so it does not count.
function isHiddenBehind(element: Element, sheet: Element): boolean {
  if (sheet.contains(element)) return false
  const box = element.getBoundingClientRect()
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
  return sheet.contains(hit)
}

// A sheet for when the panel does not fit beside the table: below it nobody would see it.
export function CardSheet({
  needsValue,
  atSide,
  children,
}: {
  needsValue: boolean
  atSide: boolean
  children: ReactNode
}) {
  const copy = useCopy()
  const { id, trigger, expanded, toggle, close, dismiss, closeOnEscape } =
    usePanelDisclosure(needsValue)
  const sheet = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  // The focus must never sit on something the sheet hides.
  useEffect(() => {
    const node = sheet.current
    if (!expanded || !node) return
    // It can open by itself over whatever already has the focus.
    const focused = document.activeElement
    if (focused && focused !== document.body && isHiddenBehind(focused, node)) {
      closeButton.current?.focus()
    }
    const giveWay = (event: FocusEvent) => {
      if (event.target instanceof Element && isHiddenBehind(event.target, node)) dismiss()
    }
    document.addEventListener('focusin', giveWay)
    return () => document.removeEventListener('focusin', giveWay)
  }, [expanded, dismiss])

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape from anywhere inside closes the sheet
    <div onKeyDown={closeOnEscape}>
      <Button
        ref={trigger}
        data-groups-toggle
        variant="outline"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={toggle}
      >
        <Users className="size-4" aria-hidden="true" />
        {copy.groups.currentCard}
      </Button>
      <div
        ref={sheet}
        id={id}
        data-card-sheet
        className={`fixed z-40 flex-col border-border bg-surface text-foreground shadow-card ${
          atSide ? AT_SIDE : AT_BOTTOM
        } ${expanded ? 'flex' : 'hidden'}`}
      >
        {/* Outside the scrolling area, so nothing passes under the close button. */}
        <div className="flex items-center justify-between gap-2 p-3 pb-2">
          <h2 className="m-0 truncate font-serif text-lg">{copy.groups.currentCard}</h2>
          <Button
            ref={closeButton}
            variant="outline"
            size="icon"
            className="shrink-0 bg-surface"
            aria-label={copy.groups.closeCurrentCard}
            onClick={close}
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="scroll-cue min-h-0 overflow-y-auto px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  )
}
