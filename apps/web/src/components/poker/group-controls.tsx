import { deckIsNumeric, hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'
import { ChevronDown, FilePlus2, RotateCcw, UserRound } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useCopy, useLanguage } from '../../hooks/use-copy.ts'
import { useFinalStamps } from '../../hooks/use-final-stamps.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { discardRisksOf, type GroupRow } from '../../lib/card-script.ts'
import { activeGroup, hasKeptResults, viewerGroup } from '../../lib/group-turn.ts'
import { useCardScriptStore } from '../../stores/card-script-store.ts'
import { Button } from '../ui/button.tsx'
import {
  CARD_STEP_BUTTON_ID,
  CardStepButton,
  useCardStep,
} from './card-script/card-step-button.tsx'
import { DecisionArea } from './card-script/decision-area.tsx'
import { GroupRows } from './card-script/group-rows.tsx'
import { GroupChoiceList } from './group-choice-list.tsx'
import { GroupPopover } from './group-popover.tsx'
import { GROUPS_EDITOR_TRIGGER_ID, GroupsEditor } from './groups-editor.tsx'
import { HistoryPanel } from './history-panel.tsx'
import { PeoplePopover } from './people-popover.tsx'

// The target can sit in a closed panel, where it cannot take the focus: the panel's button takes it.
function focusControl(id: string) {
  document.getElementById(id)?.focus()
  if (document.activeElement === document.body) {
    document.querySelector<HTMLElement>('[data-groups-toggle]')?.focus()
  }
}

export interface GroupControlActions {
  onSetGroups: (groups: { id: string | null; name: string }[]) => void
  onPickOwnGroup: (groupId: string | null) => void
  onAssignParticipant: (participantId: string, groupId: string | null) => void
  onOpenTurn: (groupId: string) => Promise<unknown>
  onReveal: () => Promise<unknown>
  onSetFinal: (groupId: string, card: string) => Promise<boolean>
  onVoteAgain: () => void
  onNewCard: () => Promise<unknown>
  onSetTotalEnabled: (enabled: boolean) => void
}

interface GroupControlsProps extends GroupControlActions {
  view: PokerRoomView
  isFacilitator: boolean
  resetShortcutActive: boolean
  showStepButton: boolean
  split?: boolean
  // The sheet has its own title bar.
  inSheet?: boolean
}

function GroupPicker({
  view,
  onPick,
}: {
  view: PokerRoomView
  onPick: (groupId: string | null) => void
}) {
  const copy = useCopy()
  const mine = viewerGroup(view)
  return (
    <GroupPopover
      triggerLabel={
        <>
          <UserRound className="size-4" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">
            {copy.groups.pickGroupLabel}: {mine?.name ?? copy.groups.noGroup}
          </span>
          <ChevronDown className="size-4" aria-hidden="true" />
        </>
      }
      triggerClassName="w-full border border-border-strong"
      panelLabel={copy.groups.pickGroupLabel}
      panelClassName="w-64"
    >
      {(close) => (
        <GroupChoiceList
          groups={view.groups}
          selectedGroupId={mine?.id ?? null}
          onChoose={(groupId) => {
            onPick(groupId)
            close()
          }}
        />
      )}
    </GroupPopover>
  )
}

function TotalSwitch({
  enabled,
  onChange,
}: {
  enabled: boolean
  onChange: (enabled: boolean) => void
}) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      className="inline-flex min-h-9 pointer-coarse:min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-sm font-medium hover:bg-accent"
    >
      {copy.groups.totalToggle}
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 shrink-0 rounded-full ${calm ? '' : 'transition-colors'} ${enabled ? 'bg-primary' : 'bg-border'}`}
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full bg-background ${calm ? '' : 'transition-[left]'} ${enabled ? 'left-[1.125rem]' : 'left-0.5'}`}
        />
      </span>
    </button>
  )
}

function NewCardButton({
  needsConfirmation,
  warning,
  onConfirm,
}: {
  needsConfirmation: boolean
  warning: string | null
  onConfirm: () => void
}) {
  const copy = useCopy()
  const label = (
    <>
      <FilePlus2 className="size-4" aria-hidden="true" />
      {copy.groups.newCard}
    </>
  )
  return (
    <GroupPopover
      triggerLabel={label}
      triggerClassName="w-full justify-center border border-border-strong bg-surface"
      panelLabel={copy.groups.newCard}
      panelClassName="w-64"
      initialFocusSelector="[data-confirm]"
      opensPanel={needsConfirmation}
      onBeforeOpen={() => {
        if (needsConfirmation) return true
        onConfirm()
        return false
      }}
    >
      {(close) => (
        <div role="alert">
          <p className="px-1 text-[0.8125rem]">{copy.groups.confirmNewCard}</p>
          {warning && <p className="mt-2 px-1 text-[0.8125rem] font-medium">{warning}</p>}
          <div className="mt-3 flex gap-2">
            <Button
              data-confirm
              variant="primary"
              className="flex-1"
              onClick={() => {
                close()
                onConfirm()
              }}
            >
              {copy.groups.confirmStartNewCard}
            </Button>
            <Button variant="outline" className="flex-1" onClick={close}>
              {copy.groups.keep}
            </Button>
          </div>
        </div>
      )}
    </GroupPopover>
  )
}

function TotalRow({ view }: { view: PokerRoomView }) {
  const copy = useCopy()
  const language = useLanguage()
  const stamps = useFinalStamps(view)
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })
  if (!view.totalEnabled || !deckIsNumeric(view.cards)) return null
  return (
    <p className="m-0 flex justify-between px-2 text-[0.8125rem] font-semibold text-primary">
      {copy.groups.totalLabel}
      <span
        key={stamps.total ? stamps.version : 0}
        className={`font-mono ${stamps.total ? 'stamp-drop' : ''}`}
        data-group-total
      >
        {view.groupTotal === null ? copy.groups.pending : format.format(view.groupTotal)}
      </span>
    </p>
  )
}

export function GroupControls(props: GroupControlsProps) {
  const {
    view,
    isFacilitator,
    resetShortcutActive,
    showStepButton,
    split = false,
    inSheet = false,
    onSetGroups,
    onPickOwnGroup,
    onAssignParticipant,
    onOpenTurn,
    onReveal,
    onSetFinal,
    onVoteAgain,
    onNewCard,
    onSetTotalEnabled,
  } = props
  const copy = useCopy()
  const step = useCardStep(view)
  const hasGroups = view.groups.length > 0
  const turn = activeGroup(view)
  const hadNoGroups = useRef(!hasGroups)
  useEffect(() => {
    if (!hasGroups) {
      // Removing the last group unmounts the panel that had the focus; the felt's button takes it.
      if (!hadNoGroups.current && isFacilitator && document.activeElement === document.body) {
        document.getElementById(GROUPS_EDITOR_TRIGGER_ID)?.focus()
      }
      hadNoGroups.current = true
      return
    }
    // The felt's "Add groups" button unmounts when the first group appears, taking the focus with it.
    const focusWasLost = document.activeElement === document.body
    if (hadNoGroups.current && isFacilitator && focusWasLost) {
      focusControl(GROUPS_EDITOR_TRIGGER_ID)
    }
    hadNoGroups.current = false
  }, [hasGroups, isFacilitator])
  const wasRevealed = useRef(hasPhase(view, PHASE.revealed))
  const isRevealed = hasPhase(view, PHASE.revealed)
  useEffect(() => {
    const justRevealed = isRevealed && !wasRevealed.current
    wasRevealed.current = isRevealed
    // A disabled or replaced Reveal drops the focus to the page.
    if (justRevealed && isFacilitator && document.activeElement === document.body) {
      focusControl(CARD_STEP_BUTTON_ID)
    }
  }, [isRevealed, isFacilitator])
  // The row that called a group is disabled or gone once the turn opens.
  useEffect(() => {
    const focused = document.activeElement
    if (!isFacilitator || !focused) return
    if (focused.closest('li') && focused.matches(':disabled')) focusControl(CARD_STEP_BUTTON_ID)
  }, [view.activeGroupId, view.round, isFacilitator])
  if (!hasGroups && view.history.length === 0) return null

  const { guard, edit } = useCardScriptStore.getState()
  const voteAgain = () => {
    if (turn) guard(discardRisksOf(view, turn.id), onVoteAgain)
  }
  const call = ({ group }: GroupRow) => {
    if (group.id === turn?.id) return voteAgain()
    guard(discardRisksOf(view, group.id), () => void onOpenTurn(group.id))
  }
  const votesAtRisk = discardRisksOf(view, null).length > 0
  const unconfirmed = view.groupResults.some((result) => result.final === null)

  const column = split ? 'flex flex-col gap-2' : 'contents'
  const ownGroup = hasGroups && (
    <div className="flex flex-wrap items-center justify-between gap-1">
      <GroupPicker view={view} onPick={onPickOwnGroup} />
      {isFacilitator && deckIsNumeric(view.cards) && (
        <TotalSwitch enabled={view.totalEnabled} onChange={onSetTotalEnabled} />
      )}
    </div>
  )

  return (
    <section
      aria-label={copy.groups.currentCard}
      className={`${split ? 'grid grid-cols-[18rem_minmax(0,1fr)] items-start [&_ul]:max-h-36' : 'flex flex-col'} gap-2 [&>*]:min-w-0`}
    >
      {!inSheet && (
        <div className="col-span-full flex items-center justify-between gap-2">
          <h2 className="m-0 truncate font-serif text-lg">{copy.groups.currentCard}</h2>
          <HistoryPanel history={view.history} />
        </div>
      )}
      <div className={column}>
        {hasGroups && (
          <>
            <GroupRows
              view={view}
              controls={isFacilitator ? { onCall: call, onEdit: edit } : null}
            />
            <TotalRow view={view} />
          </>
        )}
        {split && ownGroup}
      </div>
      {hasGroups && isFacilitator && (
        <div className={column}>
          <DecisionArea view={view} step={step} fallbackFocusId={CARD_STEP_BUTTON_ID} />
          {showStepButton && (
            <CardStepButton
              view={view}
              className="w-full"
              actions={{
                openTurn: onOpenTurn,
                reveal: onReveal,
                setFinal: onSetFinal,
                newCard: onNewCard,
              }}
            />
          )}
          <div className="grid grid-cols-2 gap-1">
            <Button
              variant="outline"
              onClick={voteAgain}
              disabled={turn === null}
              title={resetShortcutActive ? copy.groups.voteAgainShortcut : undefined}
              aria-keyshortcuts={resetShortcutActive ? 'N' : undefined}
              className="px-1!"
            >
              <RotateCcw className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{copy.groups.voteAgain}</span>
            </Button>
            <NewCardButton
              needsConfirmation={hasKeptResults(view) || view.cardNote !== null || votesAtRisk}
              warning={unconfirmed ? copy.groups.unconfirmedValues : null}
              onConfirm={() => void onNewCard()}
            />
            <PeoplePopover
              view={view}
              onAssign={onAssignParticipant}
              triggerClassName="w-full justify-center border border-border-strong"
            />
            <GroupsEditor
              view={view}
              onSave={onSetGroups}
              triggerClassName="w-full justify-center border border-border-strong"
            />
          </div>
        </div>
      )}
      {!split && ownGroup}
      {inSheet && (
        <div className="col-span-full">
          <HistoryPanel history={view.history} />
        </div>
      )}
    </section>
  )
}
