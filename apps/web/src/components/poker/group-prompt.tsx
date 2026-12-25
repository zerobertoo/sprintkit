import type { PokerRoomView } from '@sprintkit/shared'
import { ChevronDown } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { activeGroup } from '../../lib/group-turn.ts'
import { GroupChoiceList } from './group-choice-list.tsx'
import { GroupPopover } from './group-popover.tsx'

/** Asks who has no group to pick one, in the line that would say why the cards are off. */
export function GroupPrompt({
  view,
  onPick,
}: {
  view: PokerRoomView
  onPick: (groupId: string | null) => void
}) {
  const copy = useCopy()
  const turn = activeGroup(view)
  const box = useRef<HTMLSpanElement>(null)
  const label = turn
    ? `${copy.groups.turnOf(turn.name)} · ${copy.groups.chooseYourGroup}`
    : copy.groups.chooseYourGroup

  // Picking removes the prompt along with the focused button; whatever holds the prompt takes the focus.
  useLayoutEffect(() => {
    const node = box.current
    return () => {
      if (node?.contains(document.activeElement)) {
        node.closest<HTMLElement>('[tabindex]')?.focus()
      }
    }
  }, [])

  return (
    <span ref={box} className="pointer-events-auto inline-flex max-w-full">
      <GroupPopover
        triggerLabel={
          <>
            <span className="truncate">{label}</span>
            <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
          </>
        }
        triggerClassName="relative max-w-full min-h-6! pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-2.5 gap-1! px-2! text-[0.8125rem]! underline underline-offset-4 pointer-coarse:min-h-11! min-[480px]:pointer-coarse:min-h-6!"
        panelLabel={copy.groups.pickGroupLabel}
        panelClassName="w-64"
      >
        {(close) => (
          <GroupChoiceList
            groups={view.groups}
            selectedGroupId={null}
            onChoose={(groupId) => {
              close()
              onPick(groupId)
            }}
          />
        )}
      </GroupPopover>
    </span>
  )
}
