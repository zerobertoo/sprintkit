import type { RoomKind } from '@sprintkit/shared'
import { ClipboardList, Spade } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'

interface ModePickerProps {
  value: RoomKind
  onChange: (kind: RoomKind) => void
  // Unlocks coming-soon modes, e.g. through ?preview=poker for testing.
  previewModes?: ReadonlySet<RoomKind>
}

const MODE_ICONS = { poker: Spade, retro: ClipboardList } as const

// Visible but not selectable until the mode is ready for launch.
export const COMING_SOON_MODES: ReadonlySet<RoomKind> = new Set(['poker'])

// Toggle buttons rather than a native select or radio: same look and behavior on every system.
export function ModePicker({ value, onChange, previewModes }: ModePickerProps) {
  const copy = useCopy()
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 text-[0.8125rem] font-medium">{copy.modes.label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {(['retro', 'poker'] as const).map((kind) => {
          const selected = kind === value
          const comingSoon = COMING_SOON_MODES.has(kind) && !previewModes?.has(kind)
          const Icon = MODE_ICONS[kind]
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={selected}
              disabled={comingSoon}
              onClick={() => onChange(kind)}
              className={`relative flex min-h-12 items-center gap-2 rounded-md border px-3.5 text-left text-[0.8125rem] ${
                comingSoon
                  ? 'cursor-not-allowed border-dashed border-border bg-transparent text-muted-foreground'
                  : selected
                    ? 'cursor-pointer border-primary bg-accent text-primary'
                    : 'cursor-pointer border-border-strong bg-surface text-foreground hover:bg-accent'
              }`}
            >
              <Icon className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span className="min-w-0 flex-1">{copy.modes[kind]}</span>
              {comingSoon && (
                <ComingSoonBadge className="absolute -top-2.5 right-2 bg-background" />
              )}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function ComingSoonBadge({ className = '' }: { className?: string }) {
  const copy = useCopy()
  return (
    <span
      className={`shrink-0 rounded-full border border-border px-2 py-0.5 font-mono text-[0.6875rem] leading-none whitespace-nowrap text-muted-foreground ${className}`}
    >
      {copy.modes.comingSoon}
    </span>
  )
}
