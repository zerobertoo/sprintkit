import type { PokerRoomView } from '@sprintkit/shared'
import { useRef } from 'react'
import { useCopy } from '../../../hooks/use-copy.ts'
import { type CardActions, runCardStep } from '../../../lib/card-actions.ts'
import { CARD_STEP, type CardStep, cardStepOf } from '../../../lib/card-script.ts'
import type { Copy } from '../../../lib/i18n/en.ts'
import { useCardScriptStore } from '../../../stores/card-script-store.ts'
import { Button } from '../../ui/button.tsx'
import { ShortcutKey } from '../../ui/shortcut-key.tsx'
import { PEOPLE_TRIGGER_ID } from '../people-popover.tsx'

export const CARD_STEP_BUTTON_ID = 'card-step-button'

export type CardStepActions = Omit<CardActions, 'openPeople'>

function labelOf(step: CardStep, copy: Copy): string {
  const labels = copy.groups.step
  switch (step.kind) {
    case CARD_STEP.assign:
      return labels.assign
    case CARD_STEP.call:
      return labels.call(step.group.name)
    case CARD_STEP.reveal:
      return labels.reveal(step.group.name)
    case CARD_STEP.confirm:
      if (step.value === null) return labels.pickValue(step.group.name)
      return step.next
        ? labels.confirmAndCall(step.value, step.next.name)
        : labels.confirm(step.group.name, step.value)
    case CARD_STEP.nextCard:
      return labels.nextCard
  }
}

export function useCardStep(view: PokerRoomView): CardStep {
  const picked = useCardScriptStore((state) => state.picked)
  const editingGroupId = useCardScriptStore((state) => state.editingGroupId)
  return cardStepOf(view, { picked, editingGroupId })
}

/** The one button that moves the card forward; its label says what the press does. */
export function CardStepButton({
  view,
  actions,
  className = '',
}: {
  view: PokerRoomView
  actions: CardStepActions
  className?: string
}) {
  const copy = useCopy()
  const step = useCardStep(view)
  const running = useRef(false)
  const label = labelOf(step, copy)
  const disabled =
    (step.kind === CARD_STEP.reveal && !step.ready) ||
    (step.kind === CARD_STEP.confirm && step.value === null)

  // A second press while the first is still on its way would act on the next step unseen.
  async function press() {
    if (disabled || running.current) return
    running.current = true
    useCardScriptStore.getState().reset()
    try {
      await runCardStep(step, view.activeGroupId, {
        ...actions,
        openPeople: () => document.getElementById(PEOPLE_TRIGGER_ID)?.click(),
      })
    } finally {
      running.current = false
    }
  }

  return (
    <Button
      id={CARD_STEP_BUTTON_ID}
      variant="primary"
      // Not `disabled`, which would drop the focus between one step and the next.
      aria-disabled={disabled}
      onClick={() => void press()}
      title={label}
      aria-keyshortcuts={step.kind === CARD_STEP.reveal ? 'R' : undefined}
      className={`aria-disabled:cursor-not-allowed aria-disabled:opacity-60 h-12 max-w-full whitespace-normal! text-center leading-tight ${className}`}
    >
      <span className="line-clamp-2 [overflow-wrap:anywhere]">{label}</span>
      {step.kind === CARD_STEP.reveal && <ShortcutKey>R</ShortcutKey>}
    </Button>
  )
}
