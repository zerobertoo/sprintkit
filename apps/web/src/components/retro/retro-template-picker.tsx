import { Check, Columns3 } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { RETRO_TEMPLATE_IDS, type RetroTemplateId } from '../../lib/retro-templates.ts'

interface RetroTemplatePickerProps {
  value: RetroTemplateId
  onChange: (id: RetroTemplateId) => void
}

// Not a native select, so it looks and behaves the same on every system.
export function RetroTemplatePicker({ value, onChange }: RetroTemplatePickerProps) {
  const copy = useCopy()
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 text-[0.8125rem] font-medium">{copy.retro.templateLabel}</legend>
      <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
        {RETRO_TEMPLATE_IDS.map((id) => {
          const selected = id === value
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(id)}
              className={`flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-md border px-3.5 py-2 text-left text-[0.8125rem] ${
                selected
                  ? 'border-primary bg-accent text-primary'
                  : 'border-border-strong bg-surface text-foreground hover:bg-accent'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Columns3 className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                {copy.retro.templateNames[id]}
              </span>
              {selected && <Check className="size-4 shrink-0" aria-hidden="true" />}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-[0.8125rem] text-muted-foreground">{copy.retro.templateHint}</p>
    </fieldset>
  )
}
