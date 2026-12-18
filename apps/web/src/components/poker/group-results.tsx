import { useCopy, useLanguage } from '../../hooks/use-copy.ts'
import { useFinalStamps } from '../../hooks/use-final-stamps.ts'
import { groupColorOf } from '../../lib/group-palette.ts'
import {
  GROUP_VALUE_STATUS,
  type GroupValueStatus,
  groupResultsSummaryOf,
  missingVotersOf,
} from '../../lib/group-results.ts'
import { FinalValuePopover } from './final-value-popover.tsx'

type GroupResultsView = Parameters<typeof groupResultsSummaryOf>[0] &
  Parameters<typeof missingVotersOf>[0]

interface GroupResultsProps {
  view: GroupResultsView
  isFacilitator: boolean
  onSetFinal: (groupId: string, card: string) => void
}

// Both words share one grid cell, so the badge keeps its width whichever one is shown.
function ValueStatusBadge({ status }: { status: GroupValueStatus }) {
  const copy = useCopy()
  const shown = status === GROUP_VALUE_STATUS.final ? copy.groups.final : copy.groups.proposal
  return (
    <span
      className={`inline-grid text-xs text-muted-foreground ${status === GROUP_VALUE_STATUS.none ? 'invisible' : ''}`}
    >
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {copy.groups.proposal}
      </span>
      <span className="col-start-1 row-start-1">
        {status === GROUP_VALUE_STATUS.none ? '' : shown}
      </span>
    </span>
  )
}

// The block keeps its height while empty, so the first kept result does not push the table or the deck.
export function GroupResults({ view, isFacilitator, onSetFinal }: GroupResultsProps) {
  const copy = useCopy()
  const language = useLanguage()
  const summary = groupResultsSummaryOf(view)
  const stamps = useFinalStamps(view)
  if (!summary) return null

  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })
  const pending = copy.groups.pending

  return (
    <section
      aria-label={copy.groups.resultsTitle}
      className="mx-auto flex min-h-12 w-full max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[0.9375rem]"
    >
      <ul className="m-0 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 p-0">
        {summary.entries.map(({ group, value, status }, index) => {
          const kept = view.groupResults.find(({ groupId }) => groupId === group.id)
          return (
            <li key={group.id} className="flex list-none items-center gap-3">
              {index > 0 && (
                <span aria-hidden="true" className="text-muted-foreground">
                  ·
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: groupColorOf(view.groups, group.id) ?? undefined }}
                />
                <span className="font-medium">{group.name}</span>
                <span
                  key={stamps.groupIds.has(group.id) ? stamps.version : 0}
                  className={`font-mono ${stamps.groupIds.has(group.id) ? 'stamp-drop' : ''}`}
                  data-group-value={group.id}
                >
                  {value ?? pending}
                </span>
                <ValueStatusBadge status={status} />
              </span>
              {isFacilitator && (
                <span
                  className={status === GROUP_VALUE_STATUS.none ? 'invisible' : undefined}
                  inert={status === GROUP_VALUE_STATUS.none}
                >
                  <FinalValuePopover
                    groupName={group.name}
                    cards={view.cards}
                    proposal={kept?.proposal ?? null}
                    final={kept?.final ?? null}
                    missingVoters={missingVotersOf(view, group.id)}
                    onPick={(card) => onSetFinal(group.id, card)}
                  />
                </span>
              )}
            </li>
          )
        })}
        {summary.total && (
          <li className="flex list-none items-center gap-3">
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              {copy.groups.totalLabel}
              <span
                key={stamps.total ? stamps.version : 0}
                className={`font-mono ${stamps.total ? 'stamp-drop' : ''}`}
                data-group-total
              >
                {summary.total.value === null ? pending : format.format(summary.total.value)}
              </span>
            </span>
          </li>
        )}
      </ul>
    </section>
  )
}
