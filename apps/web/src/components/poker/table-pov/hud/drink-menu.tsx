import { DRINK_KINDS, type DrinkKind } from '@sprintkit/shared'
import { Ban, Coffee, CupSoda, GlassWater, Leaf, Sprout, Zap } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCopy } from '../../../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../../../hooks/use-dismiss-on-outside.ts'

const DRINK_ICONS = {
  coffee: Coffee,
  tea: Leaf,
  water: GlassWater,
  juice: CupSoda,
  energy: Zap,
  mate: Sprout,
  none: Ban,
} as const

/** What the viewer is drinking, which only the others can see on the table. */
export function DrinkMenu({
  drink,
  onPick,
}: {
  drink: DrinkKind
  onPick: (drink: DrinkKind) => void
}) {
  const copy = useCopy()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const Current = DRINK_ICONS[drink]
  const label = `${copy.drinks.open}: ${copy.drinks.names[drink]}`

  const close = useCallback(() => {
    setOpen(false)
    if (panelRef.current?.contains(document.activeElement)) {
      triggerRef.current?.focus({ preventScroll: true })
    }
  }, [])
  const insideRefs = useMemo(() => [containerRef], [])
  useDismissOnOutside(open, close, insideRefs)

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus()
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        onClick={() => setOpen((current) => !current)}
        className="grid h-11 w-9 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <Current className="size-5" aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={copy.drinks.open}
          className="absolute right-0 bottom-full z-50 mb-2 flex w-44 flex-col rounded-lg border border-border bg-surface p-2 shadow-card"
        >
          {DRINK_KINDS.map((kind) => {
            const Icon = DRINK_ICONS[kind]
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={kind === drink}
                onClick={() => {
                  onPick(kind)
                  close()
                }}
                className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-[0.8125rem] hover:bg-accent ${
                  kind === drink ? 'bg-accent font-medium text-primary' : ''
                }`}
              >
                <Icon className="size-4" aria-hidden="true" />
                {copy.drinks.names[kind]}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
