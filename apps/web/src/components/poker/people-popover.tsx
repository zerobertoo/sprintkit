import type { PokerRoomView, RoomGroup } from '@sprintkit/shared'
import { ChevronDown, UserRoundCog } from 'lucide-react'
import { useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { SEGMENTED_GROUP_LIMIT, unassignedCountOf } from '../../lib/group-editing.ts'
import { groupColorOf } from '../../lib/group-palette.ts'
import { GroupChoiceList } from './group-choice-list.tsx'
import { GroupPopover } from './group-popover.tsx'

export const PEOPLE_TRIGGER_ID = 'people-trigger'

type Assign = (participantId: string, groupId: string | null) => void

interface PersonRowProps {
  person: PokerRoomView['participants'][number]
  groups: readonly RoomGroup[]
  onAssign: Assign
}

function SegmentedChoice({ person, groups, onAssign }: PersonRowProps) {
  const copy = useCopy()
  const current = groups.find((group) => group.id === person.groupId)?.id ?? null
  return (
    <fieldset className="m-0 flex flex-wrap gap-1 border-0 p-0">
      <legend className="sr-only">{copy.groups.groupOf(person.name)}</legend>
      {[...groups, { id: null, name: copy.groups.none }].map((group) => (
        <button
          key={group.id ?? 'none'}
          type="button"
          aria-pressed={current === group.id}
          onClick={() => onAssign(person.id, group.id)}
          className={`inline-flex min-h-9 pointer-coarse:min-h-11 max-w-32 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[0.8125rem] hover:bg-accent ${
            current === group.id ? 'border-primary bg-accent font-semibold' : 'border-border-strong'
          }`}
        >
          {group.id !== null && (
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: groupColorOf(groups, group.id) ?? undefined }}
            />
          )}
          <span className="truncate">{group.name}</span>
        </button>
      ))}
    </fieldset>
  )
}

// Opens inside the panel: a second popover would count as a press outside this one and close it.
function ListChoice({ person, groups, onAssign }: PersonRowProps) {
  const copy = useCopy()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const current = groups.find((group) => group.id === person.groupId)
  return (
    <div className="w-full">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-label={`${copy.groups.groupOf(person.name)}: ${current?.name ?? copy.groups.noGroup}`}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-9 pointer-coarse:min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border border-border-strong px-2 text-[0.8125rem] hover:bg-accent"
      >
        <span className="min-w-0 flex-1 truncate text-left">
          {current?.name ?? copy.groups.noGroup}
        </span>
        <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
      </button>
      {open && (
        <GroupChoiceList
          groups={groups}
          selectedGroupId={current?.id ?? null}
          onChoose={(groupId) => {
            onAssign(person.id, groupId)
            setOpen(false)
            trigger.current?.focus()
          }}
        />
      )}
    </div>
  )
}

export function PeoplePopover({
  view,
  onAssign,
  triggerClassName = '',
}: {
  view: Pick<PokerRoomView, 'groups' | 'participants'>
  onAssign: Assign
  triggerClassName?: string
}) {
  const copy = useCopy()
  const Choice = view.groups.length > SEGMENTED_GROUP_LIMIT ? ListChoice : SegmentedChoice
  return (
    <GroupPopover
      triggerLabel={
        <>
          <UserRoundCog className="size-4" aria-hidden="true" />
          {copy.groups.people}
        </>
      }
      triggerClassName={triggerClassName}
      triggerId={PEOPLE_TRIGGER_ID}
      panelLabel={copy.groups.people}
      panelClassName="w-96"
    >
      {() => (
        <div>
          <p className="m-0 px-1 text-sm font-semibold">
            {copy.groups.withoutGroup(unassignedCountOf(view))}
          </p>
          <p className="m-0 px-1 pb-2 text-xs text-muted-foreground">{copy.groups.peopleHint}</p>
          <ul className="m-0 flex list-none flex-col p-0">
            {view.participants
              .filter((person) => person.connected)
              .map((person) => (
                <li
                  key={person.id}
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border px-1 py-2"
                >
                  <span className="min-w-0 max-w-full truncate text-[0.8125rem]">
                    {person.name}
                  </span>
                  <Choice person={person} groups={view.groups} onAssign={onAssign} />
                </li>
              ))}
          </ul>
        </div>
      )}
    </GroupPopover>
  )
}
