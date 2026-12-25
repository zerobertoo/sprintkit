import { deckIsNumeric, hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'
import { ChevronDown, CircleDot, FilePlus2, RotateCcw, UserRound } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { activeGroup, hasKeptResults, viewerGroup } from '../../lib/group-turn.ts'
import { Button } from '../ui/button.tsx'
import { ShortcutKey } from '../ui/shortcut-key.tsx'
import { GroupChoiceList } from './group-choice-list.tsx'
import { GroupPopover } from './group-popover.tsx'
import { GROUPS_EDITOR_TRIGGER_ID, GroupsEditor } from './groups-editor.tsx'
import { HistoryPanel } from './history-panel.tsx'
import { PeoplePopover } from './people-popover.tsx'

const VOTE_AGAIN_BUTTON_ID = 'vote-again-button'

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
  onOpenTurn: (groupId: string | null) => void
  onVoteAgain: () => void
  onNewCard: () => void
  onSetTotalEnabled: (enabled: boolean) => void
}

interface GroupControlsProps extends GroupControlActions {
  view: PokerRoomView
  isFacilitator: boolean
  resetShortcutActive: boolean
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
      triggerClassName="w-56 border border-border-strong"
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

function TurnPicker({
  view,
  onOpenTurn,
}: {
  view: PokerRoomView
  onOpenTurn: (groupId: string | null) => void
}) {
  const copy = useCopy()
  const turn = activeGroup(view)
  return (
    <GroupPopover
      triggerLabel={
        <>
          <CircleDot className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">
            {turn ? copy.groups.turnTrigger(turn.name) : copy.groups.openATurnTrigger}
          </span>
          <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
        </>
      }
      triggerClassName="w-48 border border-border-strong"
      panelLabel={copy.groups.turnsLabel}
      panelClassName="w-64"
    >
      {(close) => (
        <GroupChoiceList
          groups={view.groups}
          selectedGroupId={view.activeGroupId}
          noneLabel={copy.groups.noOne}
          selectedLabel={copy.groups.inTurn}
          onChoose={(groupId) => {
            if (groupId !== view.activeGroupId) onOpenTurn(groupId)
            close()
          }}
        />
      )}
    </GroupPopover>
  )
}

function NewCardButton({
  needsConfirmation,
  onConfirm,
}: {
  needsConfirmation: boolean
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
      triggerClassName="border border-border-strong bg-surface"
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

export function GroupControls({
  view,
  isFacilitator,
  resetShortcutActive,
  onSetGroups,
  onPickOwnGroup,
  onAssignParticipant,
  onOpenTurn,
  onVoteAgain,
  onNewCard,
  onSetTotalEnabled,
}: GroupControlsProps) {
  const copy = useCopy()
  const hasGroups = view.groups.length > 0
  const hadNoGroups = useRef(!hasGroups)
  useEffect(() => {
    if (!hasGroups) {
      // Removing the last group unmounts the row that had the focus; the felt's button takes it.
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
    // The focused Reveal button is replaced by a placeholder, so the focus would fall to the page.
    if (justRevealed && isFacilitator && document.activeElement === document.body) {
      focusControl(VOTE_AGAIN_BUTTON_ID)
    }
  }, [isRevealed, isFacilitator])
  if (!hasGroups && view.history.length === 0) return null

  return (
    <section
      aria-label={copy.groups.editorTitle}
      className="flex min-h-9 pointer-coarse:min-h-11 flex-wrap items-center gap-x-2 gap-y-1"
    >
      {hasGroups && <GroupPicker view={view} onPick={onPickOwnGroup} />}
      <HistoryPanel history={view.history} />
      {hasGroups && isFacilitator && (
        <>
          <GroupsEditor view={view} onSave={onSetGroups} />
          <PeoplePopover view={view} onAssign={onAssignParticipant} />
          <TurnPicker view={view} onOpenTurn={onOpenTurn} />
          <Button
            id={VOTE_AGAIN_BUTTON_ID}
            variant="outline"
            onClick={onVoteAgain}
            title={resetShortcutActive ? copy.groups.voteAgainShortcut : undefined}
            aria-keyshortcuts={resetShortcutActive ? 'N' : undefined}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            {copy.groups.voteAgain}
            <span className={resetShortcutActive ? '' : 'invisible'}>
              <ShortcutKey>N</ShortcutKey>
            </span>
          </Button>
          <NewCardButton
            needsConfirmation={hasKeptResults(view) || view.cardNote !== null}
            onConfirm={onNewCard}
          />
          {deckIsNumeric(view.cards) && (
            <TotalSwitch enabled={view.totalEnabled} onChange={onSetTotalEnabled} />
          )}
        </>
      )}
    </section>
  )
}
