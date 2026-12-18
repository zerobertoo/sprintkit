import { deckIsNumeric, type PokerRoomView } from '@sprintkit/shared'
import { ChevronDown, CircleDot, FilePlus2, RotateCcw, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { hasKeptResults, viewerGroup } from '../../lib/group-turn.ts'
import { Button } from '../ui/button.tsx'
import { GroupChoiceList } from './group-choice-list.tsx'
import { GroupPopover } from './group-popover.tsx'
import { GroupsEditor } from './groups-editor.tsx'

export interface GroupControlActions {
  onSetGroups: (groups: { id: string | null; name: string }[]) => void
  onPickOwnGroup: (groupId: string | null) => void
  onOpenTurn: (groupId: string | null) => void
  onVoteAgain: () => void
  onNewCard: () => void
  onSetTotalEnabled: (enabled: boolean) => void
}

interface GroupControlsProps extends GroupControlActions {
  view: PokerRoomView
  isFacilitator: boolean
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
          <span className="max-w-40 truncate">
            {copy.groups.pickGroupLabel}: {mine?.name ?? copy.groups.noGroup}
          </span>
          <ChevronDown className="size-4" aria-hidden="true" />
        </>
      }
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
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-[0.8125rem] font-medium hover:bg-accent"
    >
      {copy.groups.totalToggle}
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${enabled ? 'bg-primary' : 'bg-border'}`}
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full bg-background transition-[left] ${enabled ? 'left-[1.125rem]' : 'left-0.5'}`}
        />
      </span>
    </button>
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
  const [asking, setAsking] = useState(false)
  if (asking) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 rounded-md border border-border px-3 py-1"
      >
        <p className="text-xs">{copy.groups.confirmNewCard}</p>
        <Button
          variant="primary"
          onClick={() => {
            setAsking(false)
            onConfirm()
          }}
        >
          {copy.groups.confirmStartNewCard}
        </Button>
        <Button variant="outline" onClick={() => setAsking(false)}>
          {copy.groups.keep}
        </Button>
      </div>
    )
  }
  return (
    <Button variant="outline" onClick={needsConfirmation ? () => setAsking(true) : onConfirm}>
      <FilePlus2 className="size-4" aria-hidden="true" />
      {copy.groups.newCard}
    </Button>
  )
}

/**
 * The group controls above the table. A room without groups shows the facilitator only "Add groups" and
 * nobody else anything; with groups, everyone gets the group picker and the facilitator the turn controls.
 */
export function GroupControls({
  view,
  isFacilitator,
  onSetGroups,
  onPickOwnGroup,
  onOpenTurn,
  onVoteAgain,
  onNewCard,
  onSetTotalEnabled,
}: GroupControlsProps) {
  const copy = useCopy()
  const hasGroups = view.groups.length > 0
  if (!hasGroups && !isFacilitator) return null

  return (
    <section
      aria-label={copy.groups.editorTitle}
      className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1"
    >
      {hasGroups && <GroupPicker view={view} onPick={onPickOwnGroup} />}
      {isFacilitator && (
        <>
          <GroupsEditor view={view} onSave={onSetGroups} />
          {hasGroups && (
            <>
              <ul
                aria-label={copy.groups.turnsLabel}
                className="m-0 flex list-none flex-wrap items-center gap-1 p-0"
              >
                {view.groups.map((group) => {
                  const inTurn = group.id === view.activeGroupId
                  return (
                    <li key={group.id}>
                      <Button
                        variant={inTurn ? 'primary' : 'outline'}
                        aria-pressed={inTurn}
                        onClick={() => onOpenTurn(group.id)}
                      >
                        {inTurn ? <CircleDot className="size-4" aria-hidden="true" /> : null}
                        {copy.groups.openTurn(group.name)}
                        {inTurn && <span className="text-xs">({copy.groups.inTurn})</span>}
                      </Button>
                    </li>
                  )
                })}
                {view.activeGroupId !== null && (
                  <li>
                    <Button variant="ghost" onClick={() => onOpenTurn(null)}>
                      {copy.groups.closeTurn}
                    </Button>
                  </li>
                )}
              </ul>
              <Button variant="outline" onClick={onVoteAgain}>
                <RotateCcw className="size-4" aria-hidden="true" />
                {copy.groups.voteAgain}
              </Button>
              <NewCardButton needsConfirmation={hasKeptResults(view)} onConfirm={onNewCard} />
              {deckIsNumeric(view.cards) && (
                <TotalSwitch enabled={view.totalEnabled} onChange={onSetTotalEnabled} />
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
