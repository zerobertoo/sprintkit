import { Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { useCopy } from '../../../../hooks/use-copy.ts'
import { usePanelDisclosure } from '../../../../hooks/use-panel-disclosure.ts'
import { Button } from '../../../ui/button.tsx'

export function GroupsDisclosure({
  hasGroups,
  needsValue,
  split,
  children,
}: {
  // A value only the panel can take, so it must not stay closed.
  needsValue: boolean
  // The controls stay mounted without groups, so they can move the focus when the first one appears.
  hasGroups: boolean
  // Two columns, for a stage too short to stack them. So wide a panel stays closed until asked for.
  split: boolean
  children: ReactNode
}) {
  const copy = useCopy()
  const { id, trigger, expanded, toggle, closeOnEscape } = usePanelDisclosure(needsValue)

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape from anywhere inside closes the panel
    <div
      onKeyDown={closeOnEscape}
      className={`absolute top-17 left-4 z-[45] cursor-default max-w-[calc(100%-2rem)] ${hasGroups ? '' : 'hidden'}`}
    >
      {/* The wrapper hides it: the button's own display class would win over `hidden`. */}
      <div className={split ? '' : 'hidden @max-[75rem]:block'}>
        <Button
          ref={trigger}
          data-hud-block
          data-groups-toggle
          variant="outline"
          className="bg-surface"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={toggle}
        >
          <Users className="size-4" aria-hidden="true" />
          {copy.groups.editorTitle}
        </Button>
      </div>
      <div
        id={id}
        data-hud-block
        className={`overflow-y-auto rounded-2xl border border-border bg-surface px-2 py-1 ${
          split
            ? `mt-1 w-[33.5rem] max-w-full max-h-[calc(var(--stage-height)-var(--hand-clearance)-10.5rem)] ${expanded ? '' : 'hidden'}`
            : `max-h-[calc(var(--stage-height)-var(--hand-clearance)-13.5rem)] @max-[75rem]:max-h-[calc(var(--stage-height)-var(--hand-clearance)-10.5rem)] @max-[75rem]:mt-1 @max-[75rem]:w-[22rem] @max-[75rem]:[&>section]:justify-center @min-[75rem]:w-[19rem] ${expanded ? '' : '@max-[75rem]:hidden'}`
        }`}
      >
        {children}
      </div>
    </div>
  )
}
