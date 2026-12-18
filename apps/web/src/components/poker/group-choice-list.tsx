import type { RoomGroup } from '@sprintkit/shared'
import { Check } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { groupColorOf } from '../../lib/group-palette.ts'

interface GroupChoiceListProps {
  groups: readonly RoomGroup[]
  selectedGroupId: string | null
  onChoose: (groupId: string | null) => void
  noneLabel?: string
  // Text shown beside the chosen group, so the state never depends on the check or the color alone.
  selectedLabel?: string
}

/** The groups plus "No group" as a list of buttons; the chosen one is marked with a check and aria-pressed. */
export function GroupChoiceList({
  groups,
  selectedGroupId,
  onChoose,
  noneLabel,
  selectedLabel,
}: GroupChoiceListProps) {
  const copy = useCopy()
  const choices: { id: string | null; name: string }[] = [
    ...groups,
    { id: null, name: noneLabel ?? copy.groups.noGroup },
  ]
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {choices.map((choice) => {
        const selected = choice.id === selectedGroupId
        const color = groupColorOf([...groups], choice.id)
        return (
          <li key={choice.id ?? 'none'}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onChoose(choice.id)}
              className={`inline-flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left text-[0.8125rem] hover:bg-accent ${
                selected ? 'bg-accent font-semibold' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full border border-border-strong"
                style={color ? { backgroundColor: color } : undefined}
              />
              <span className="min-w-0 flex-1 truncate">{choice.name}</span>
              {selected && selectedLabel && choice.id !== null && (
                <span className="text-xs text-muted-foreground">{selectedLabel}</span>
              )}
              {selected && <Check className="size-4 shrink-0" aria-hidden="true" />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
