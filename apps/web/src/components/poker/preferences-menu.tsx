import { Settings2 } from 'lucide-react'
import { type ReactNode, useCallback, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../hooks/use-dismiss-on-outside.ts'
import { Button } from '../ui/button.tsx'

export interface Preference {
  // Stable across languages, so switching it does not remount the row and drop the focus.
  id: string
  label: string
  control: ReactNode
}

export function PreferencesMenu({ preferences }: { preferences: Preference[] }) {
  const copy = useCopy()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => {
    // Closing unmounts the focused control: the keyboard goes back to the trigger.
    if (containerRef.current?.contains(document.activeElement)) triggerRef.current?.focus()
    setOpen(false)
  }, [])
  useDismissOnOutside(open, close, containerRef)

  return (
    <div ref={containerRef} className="relative">
      <Button
        ref={triggerRef}
        variant="outline"
        size="icon"
        aria-label={copy.header.preferences}
        title={copy.header.preferences}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Settings2 className="size-4" aria-hidden="true" />
      </Button>
      {open && (
        <ul className="absolute top-full right-0 z-40 m-0 mt-1 flex w-56 list-none flex-col gap-1 rounded-md border border-border bg-surface p-1 shadow-small-card">
          {preferences.map(({ id, label, control }) => (
            <li key={id} className="flex items-center justify-between gap-3 px-2 py-1 text-sm">
              {label}
              {control}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
