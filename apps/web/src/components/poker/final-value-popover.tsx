import { COFFEE_CARD } from '@sprintkit/shared'
import { Check } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { GroupPopover } from './group-popover.tsx'

interface FinalValuePopoverProps {
  groupName: string
  cards: readonly string[]
  proposal: string | null
  final: string | null
  missingVoters: number
  onPick: (card: string) => void
}

// Picking a card confirms it, so confirming the proposal as it is means tapping the card already marked.
export function FinalValuePopover({
  groupName,
  cards,
  proposal,
  final,
  missingVoters,
  onPick,
}: FinalValuePopoverProps) {
  const copy = useCopy()
  const marked = final ?? proposal
  const title = copy.groups.finalPickerTitle(groupName)

  return (
    <GroupPopover
      triggerLabel={copy.groups.finalValue}
      triggerAriaLabel={title}
      triggerClassName="w-32 justify-center border border-border-strong"
      panelLabel={title}
      panelClassName="w-72"
      initialFocusSelector="[aria-pressed='true']"
    >
      {(close) => (
        <div className="flex flex-col gap-2 p-1">
          <p className="m-0 text-[0.8125rem] font-medium">{title}</p>
          {proposal !== null && (
            <p className="m-0 text-xs text-muted-foreground">
              {copy.groups.proposal}: <span className="font-mono">{proposal}</span>
            </p>
          )}
          {missingVoters > 0 && (
            <p className="m-0 text-xs text-muted-foreground">
              {copy.groups.missingVoters(missingVoters, groupName)}
            </p>
          )}
          <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
            {cards
              .filter((card) => card !== COFFEE_CARD)
              .map((card) => {
                const selected = card === marked
                return (
                  <li key={card}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        onPick(card)
                        close()
                      }}
                      className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-md border px-2 font-mono text-[0.8125rem] hover:bg-accent ${
                        selected ? 'border-primary bg-accent font-semibold' : 'border-border-strong'
                      }`}
                    >
                      {card}
                      {selected && <Check className="size-3.5" aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
          </ul>
        </div>
      )}
    </GroupPopover>
  )
}
