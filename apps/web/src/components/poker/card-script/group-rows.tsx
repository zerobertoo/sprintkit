import type { PokerRoomView } from '@sprintkit/shared'
import { useEffect, useRef } from 'react'
import { useCopy } from '../../../hooks/use-copy.ts'
import { useFinalStamps } from '../../../hooks/use-final-stamps.ts'
import { GROUP_ROW_STATUS, type GroupRow, groupRowsOf } from '../../../lib/card-script.ts'
import { groupColorOf } from '../../../lib/group-palette.ts'
import type { Copy } from '../../../lib/i18n/en.ts'
import { useCardScriptStore } from '../../../stores/card-script-store.ts'

function statusTextOf(row: GroupRow, copy: Copy): string {
  const status = copy.groups.status
  switch (row.status) {
    case GROUP_ROW_STATUS.queued:
      return status.queued(row.memberCount)
    case GROUP_ROW_STATUS.voting:
      return status.voting(row.votedCount, row.memberCount)
    case GROUP_ROW_STATUS.revealed:
      return status.revealed
    case GROUP_ROW_STATUS.proposed:
      return status.proposed
    case GROUP_ROW_STATUS.confirmed:
      return status.confirmed
  }
}

export interface RowControls {
  onCall: (row: GroupRow) => void
  onEdit: (groupId: string) => void
}

// Every row has the same height whatever it says, so the card moving along shifts nothing.
export function GroupRows({
  view,
  controls,
}: {
  view: PokerRoomView
  // Null for who only follows along.
  controls: RowControls | null
}) {
  const copy = useCopy()
  const stamps = useFinalStamps(view)
  const editingGroupId = useCardScriptStore((state) => state.editingGroupId)
  const list = useRef<HTMLUListElement>(null)

  // With many groups the list scrolls; the one in turn stays in sight without moving the page.
  useEffect(() => {
    const box = list.current
    const row = box?.querySelector<HTMLElement>('[aria-current="step"]')
    if (!box || !row) return
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop
    const bottom = row.offsetTop + row.offsetHeight
    if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight
  }, [view.activeGroupId])

  return (
    <ul
      ref={list}
      className="relative m-0 flex max-h-64 list-none flex-col gap-1 overflow-y-auto p-0"
    >
      {groupRowsOf(view).map((row) => {
        const { group, status, value, hasResult } = row
        const inTurn = group.id === view.activeGroupId
        const voting = status === GROUP_ROW_STATUS.voting
        const stamped = stamps.groupIds.has(group.id)
        const shown = (
          <span
            key={stamped ? stamps.version : 0}
            className={`font-mono text-base ${stamped ? 'stamp-drop' : ''}`}
            data-group-value={group.id}
          >
            {value ?? copy.groups.pending}
          </span>
        )
        return (
          <li
            key={group.id}
            aria-current={inTurn ? 'step' : undefined}
            className={`flex h-13 shrink-0 items-center gap-2 rounded-md border px-2 ${
              inTurn ? 'border-primary bg-accent' : 'border-border'
            }`}
          >
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: groupColorOf(view.groups, group.id) ?? undefined }}
            />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[0.8125rem] font-semibold" title={group.name}>
                {group.name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {statusTextOf(row, copy)}
              </span>
            </span>
            {controls && hasResult && !voting ? (
              <button
                type="button"
                onClick={() => controls.onEdit(group.id)}
                aria-pressed={group.id === editingGroupId}
                aria-label={copy.groups.changeValue(group.name, value ?? copy.groups.pending)}
                title={copy.groups.changeValue(group.name, value ?? copy.groups.pending)}
                className="grid size-9 pointer-coarse:size-11 shrink-0 cursor-pointer place-items-center rounded-md border border-border-strong hover:bg-accent aria-pressed:border-primary aria-pressed:bg-accent"
              >
                {shown}
              </button>
            ) : (
              <span className="grid size-9 pointer-coarse:size-11 shrink-0 place-items-center">
                {shown}
              </span>
            )}
            {controls && (
              <button
                type="button"
                onClick={() => controls.onCall(row)}
                disabled={voting}
                aria-label={
                  hasResult ? copy.groups.againGroup(group.name) : copy.groups.callGroup(group.name)
                }
                className="min-h-9 pointer-coarse:min-h-11 w-18 shrink-0 cursor-pointer rounded-md px-1 text-xs font-medium hover:bg-accent disabled:invisible"
              >
                {hasResult ? copy.groups.again : copy.groups.call}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
