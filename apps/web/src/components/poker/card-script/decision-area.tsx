import { COFFEE_CARD, type PokerRoomView } from '@sprintkit/shared'
import { Check } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { useCopy } from '../../../hooks/use-copy.ts'
import {
  CARD_STEP,
  type CardStep,
  DISCARD_RISK,
  type DiscardRiskKind,
} from '../../../lib/card-script.ts'
import { missingVotersOf } from '../../../lib/group-results.ts'
import type { Copy } from '../../../lib/i18n/en.ts'
import { useCardScriptStore } from '../../../stores/card-script-store.ts'
import { Button } from '../../ui/button.tsx'

const DISCARD_WARNING: Record<DiscardRiskKind, (group: string, copy: Copy) => string> = {
  [DISCARD_RISK.votes]: (group, copy) => copy.groups.discardVotes(group),
  [DISCARD_RISK.final]: (group, copy) => copy.groups.discardFinal(group),
  [DISCARD_RISK.turn]: (group, copy) => copy.groups.discardTurn(group),
}

function DiscardQuestion({ fallbackFocusId }: { fallbackFocusId: string }) {
  const copy = useCopy()
  const pending = useCardScriptStore((state) => state.pending)
  const accept = useCardScriptStore((state) => state.accept)
  const keep = useCardScriptStore((state) => state.keep)
  const box = useRef<HTMLDivElement>(null)

  // Whoever asked from the keyboard answers from it, and gets their place back afterwards.
  useLayoutEffect(() => {
    const asker = document.activeElement
    const node = box.current
    node?.querySelector<HTMLElement>('[data-keep]')?.focus()
    return () => {
      if (!node?.contains(document.activeElement)) return
      if (asker instanceof HTMLElement && asker !== document.body && asker.isConnected) {
        asker.focus()
      } else document.getElementById(fallbackFocusId)?.focus()
    }
  }, [fallbackFocusId])

  if (!pending) return null
  return (
    <div ref={box} role="alert">
      {pending.risks.map(({ risk, groupName }) => (
        <p key={risk} className="m-0 text-[0.8125rem]">
          {DISCARD_WARNING[risk](groupName, copy)}
        </p>
      ))}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="primary" onClick={accept}>
          {copy.groups.discard}
        </Button>
        <Button data-keep variant="outline" onClick={keep}>
          {copy.groups.keep}
        </Button>
      </div>
    </div>
  )
}

function ValueChooser({
  view,
  step,
}: {
  view: PokerRoomView
  step: Extract<CardStep, { kind: typeof CARD_STEP.confirm }>
}) {
  const copy = useCopy()
  const pick = useCardScriptStore((state) => state.pick)
  const missing = missingVotersOf(view, step.group.id)
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-1 p-0 text-xs text-muted-foreground">
        {copy.groups.valueFor(step.group.name)}
        {missing > 0 && ` · ${copy.groups.missingVoters(missing, step.group.name)}`}
      </legend>
      <div className="flex flex-wrap gap-1">
        {view.cards
          .filter((card) => card !== COFFEE_CARD)
          .map((card) => (
            <button
              key={card}
              type="button"
              aria-pressed={card === step.value}
              onClick={() => pick(step.group.id, card)}
              className={`inline-flex min-h-9 pointer-coarse:min-h-11 min-w-9 pointer-coarse:min-w-11 cursor-pointer items-center justify-center gap-1 rounded-md border px-2 font-mono text-[0.8125rem] hover:bg-accent ${
                card === step.value
                  ? 'border-primary bg-accent font-semibold'
                  : 'border-border-strong'
              }`}
            >
              {card}
              {card === step.value && <Check className="size-3.5" aria-hidden="true" />}
            </button>
          ))}
      </div>
    </fieldset>
  )
}

// One box of fixed height for whatever needs deciding, so asking moves nothing.
export function DecisionArea({
  view,
  step,
  fallbackFocusId,
}: {
  view: PokerRoomView
  step: CardStep
  fallbackFocusId: string
}) {
  const asking = useCardScriptStore((state) => state.pending !== null)

  return (
    <div data-decision className="h-36 shrink-0 overflow-y-auto">
      {asking ? (
        <DiscardQuestion fallbackFocusId={fallbackFocusId} />
      ) : (
        step.kind === CARD_STEP.confirm && <ValueChooser view={view} step={step} />
      )}
    </div>
  )
}
