import { Users } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react'
import { useCopy } from '../../../../hooks/use-copy.ts'
import { useCardScriptStore } from '../../../../stores/card-script-store.ts'
import { useGroupsEditorStore } from '../../../../stores/groups-editor-store.ts'
import { Button } from '../../../ui/button.tsx'

export function GroupsDisclosure({
  hasGroups,
  needsValue,
  children,
}: {
  // A value only the panel can take, so it must not stay closed.
  needsValue: boolean
  // The controls stay mounted without groups, so they can move the focus when the first one appears.
  hasGroups: boolean
  children: ReactNode
}) {
  const copy = useCopy()
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  // An editor carried over from the flat table needs its button on screen to hang from.
  const editing = useGroupsEditorStore((state) => state.open)
  // The question about throwing something away can come from a shortcut while the panel is closed.
  const asking = useCardScriptStore((state) => state.pending !== null)
  const expanded = open || editing || asking || needsValue

  function handleKeyDown(event: KeyboardEvent) {
    // A popover inside closes itself first.
    if (!open || event.key !== 'Escape' || event.defaultPrevented) return
    setOpen(false)
    trigger.current?.focus()
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape from anywhere inside closes the panel
    <div
      onKeyDown={handleKeyDown}
      className={`absolute top-17 left-4 z-[45] cursor-default max-w-[calc(100%-2rem)] ${hasGroups ? '' : 'hidden'}`}
    >
      {/* The wrapper hides it: the button's own display class would win over `hidden`. */}
      <div className="hidden @max-[75rem]:block">
        <Button
          ref={trigger}
          data-hud-block
          data-groups-toggle
          variant="outline"
          className="bg-surface"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setOpen(!expanded)}
        >
          <Users className="size-4" aria-hidden="true" />
          {copy.groups.editorTitle}
        </Button>
      </div>
      <div
        id={id}
        data-hud-block
        className={`max-h-[calc(var(--stage-height)-var(--hand-clearance)-13.5rem)] overflow-y-auto rounded-2xl border border-border bg-surface px-2 py-1 @max-[75rem]:max-h-[calc(var(--stage-height)-var(--hand-clearance)-10.5rem)] @max-[75rem]:mt-1 @max-[75rem]:w-[22rem] @max-[75rem]:[&>section]:justify-center @min-[75rem]:w-[19rem] ${
          expanded ? '' : '@max-[75rem]:hidden'
        }`}
      >
        {children}
      </div>
    </div>
  )
}
