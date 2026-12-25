import type { PokerRoomView } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'
import { useCopy } from '../../../hooks/use-copy.ts'
import { type CardActions, runCardStep } from '../../../lib/card-actions.ts'
import { CARD_STEP, type CardStep, cardStepOf, DISCARD_RISK } from '../../../lib/card-script.ts'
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

// The button can sit below the fold or inside the closed first-person panel.
function openPeople() {
  const trigger = document.getElementById(PEOPLE_TRIGGER_ID)
  if (!trigger) return
  if (trigger.offsetParent === null) {
    document.querySelector<HTMLElement>('[data-groups-toggle]')?.click()
  }
  requestAnimationFrame(() => {
    trigger.scrollIntoView({ block: 'center' })
    trigger.click()
  })
}

function pickValue() {
  const value = () => document.querySelector<HTMLElement>('[data-decision] button')
  if (value()?.offsetParent === null) {
    document.querySelector<HTMLElement>('[data-groups-toggle]')?.click()
  }
  requestAnimationFrame(() => value()?.focus())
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
  const disabled = step.kind === CARD_STEP.reveal && !step.ready
  // Without a value there is nothing to send yet: the press takes the user to where one is picked.
  const choosing = step.kind === CARD_STEP.confirm && step.value === null

  // Only changes are read out; a button that just appeared says nothing.
  const lastLabel = useRef(label)
  const [announced, setAnnounced] = useState('')
  useEffect(() => {
    if (lastLabel.current === label) return
    lastLabel.current = label
    setAnnounced(label)
  }, [label])

  // A second press while the first is still on its way would act on the next step unseen.
  async function press() {
    if (disabled || running.current) return
    if (choosing) {
      pickValue()
      return
    }
    if (step.kind === CARD_STEP.nextCard && step.open) {
      const lost = [{ risk: DISCARD_RISK.turn, groupName: step.open.name }]
      useCardScriptStore.getState().guard(lost, () => void actions.newCard())
      return
    }
    running.current = true
    useCardScriptStore.getState().reset()
    try {
      await runCardStep(step, view.activeGroupId, {
        ...actions,
        openPeople,
      })
    } finally {
      running.current = false
    }
  }

  return (
    <>
      <Button
        id={CARD_STEP_BUTTON_ID}
        variant="primary"
        // Not `disabled`, which would drop the focus between one step and the next.
        aria-disabled={disabled}
        // The label changes under the pointer, so a double click or a held key must not take two steps.
        onClick={(event) => {
          if (event.detail <= 1) void press()
        }}
        onKeyDown={(event) => {
          if (event.repeat) event.preventDefault()
        }}
        title={label}
        aria-keyshortcuts={step.kind === CARD_STEP.reveal ? 'R' : undefined}
        className={`aria-disabled:cursor-not-allowed aria-disabled:opacity-60 h-12 max-w-full whitespace-normal! text-center leading-tight ${className}`}
      >
        <span className="line-clamp-2 [overflow-wrap:anywhere]">{label}</span>
        {step.kind === CARD_STEP.reveal && <ShortcutKey>R</ShortcutKey>}
      </Button>
      <span role="status" data-step-announcement className="sr-only">
        {announced}
      </span>
    </>
  )
}
