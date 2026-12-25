import { type KeyboardEvent, useId, useRef, useState } from 'react'
import { useCardScriptStore } from '../stores/card-script-store.ts'
import { useGroupsEditorStore } from '../stores/groups-editor-store.ts'

/**
 * Open state of a card panel that can be closed. It opens by itself for what only the panel can answer.
 *
 * @param needsValue whether the step waits for a value that is picked in the panel
 */
export function usePanelDisclosure(needsValue: boolean) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  // An editor carried over from the flat table needs its button on screen to hang from.
  const editing = useGroupsEditorStore((state) => state.open)
  // The question about throwing something away can come from a shortcut while the panel is closed.
  const asking = useCardScriptStore((state) => state.pending !== null)
  // It opens once for the value and then stays, or picking one would take the panel and the focus away.
  const [wasNeeded, setWasNeeded] = useState(false)
  if (needsValue !== wasNeeded) {
    setWasNeeded(needsValue)
    if (needsValue) setOpen(true)
  }
  const expanded = open || editing || asking

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  function closeOnEscape(event: KeyboardEvent) {
    // A popover inside closes itself first.
    if (open && event.key === 'Escape' && !event.defaultPrevented) close()
  }

  return { id, trigger, expanded, toggle: () => setOpen(!expanded), close, closeOnEscape }
}
