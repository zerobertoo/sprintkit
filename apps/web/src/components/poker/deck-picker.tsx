import { DECKS, type Deck } from '@sprintkit/shared'
import { Check, Layers } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'

interface DeckPickerProps {
  value: Deck
  onChange: (deck: Deck) => void
}

export function DeckPicker({ value, onChange }: DeckPickerProps) {
  const copy = useCopy()
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 text-[0.8125rem] font-medium">{copy.home.deckLabel}</legend>
      <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 min-[1100px]:grid-cols-3">
        {DECKS.map((deck) => {
          const selected = deck === value
          return (
            <button
              key={deck}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(deck)}
              className={`relative flex min-h-14 cursor-pointer items-center gap-2 rounded-md border px-3.5 py-2 text-left text-[0.8125rem] ${
                selected
                  ? 'border-primary bg-accent text-primary'
                  : 'border-border-strong bg-surface text-foreground hover:bg-accent'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Layers
                  className="size-4 shrink-0 min-[1100px]:hidden"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span className="flex min-w-0 flex-col">
                  <span>{copy.deckNames[deck]}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {copy.deckSamples[deck]}
                  </span>
                </span>
              </span>
              {selected && <Check className="absolute top-2 right-2 size-4" aria-hidden="true" />}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
