import { Users, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { usePanelDisclosure } from '../../hooks/use-panel-disclosure.ts'
import { Button } from '../ui/button.tsx'

// A bottom sheet for when the panel does not fit beside the table: below it nobody would see it.
export function CardSheet({ needsValue, children }: { needsValue: boolean; children: ReactNode }) {
  const copy = useCopy()
  const { id, trigger, expanded, toggle, close, closeOnEscape } = usePanelDisclosure(needsValue)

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
      {/* Short enough to leave the felt and its step button in sight above it. */}
      <div
        id={id}
        data-card-sheet
        className={`fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl max-h-[max(15rem,calc(100svh-28rem))] overflow-y-auto rounded-t-2xl border-x border-t border-border bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-foreground shadow-card ${
          expanded ? '' : 'hidden'
        }`}
      >
        {/* No height of its own, so it shares the title's line and stays while the sheet scrolls. */}
        <div className="sticky top-0 z-10 h-0">
          <Button
            variant="outline"
            size="icon"
            className="absolute right-0 bg-surface"
            aria-label={copy.groups.closeCurrentCard}
            onClick={close}
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="[&>section>div:first-child]:flex-wrap [&>section>div:first-child]:pr-14">
          {children}
        </div>
      </div>
    </div>
  )
}
