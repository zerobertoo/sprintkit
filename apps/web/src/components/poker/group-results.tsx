import { useCopy, useLanguage } from '../../hooks/use-copy.ts'
import { groupColorOf } from '../../lib/group-palette.ts'
import { groupResultsSummaryOf } from '../../lib/group-results.ts'

type GroupResultsView = Parameters<typeof groupResultsSummaryOf>[0]

// The block keeps its height while empty, so the first kept result does not push the table or the deck.
export function GroupResults({ view }: { view: GroupResultsView }) {
  const copy = useCopy()
  const language = useLanguage()
  const summary = groupResultsSummaryOf(view)
  if (!summary) return null

  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })
  const pending = copy.groups.pending

  return (
    <section
      aria-label={copy.groups.resultsTitle}
      className="mx-auto flex min-h-12 w-full max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[0.9375rem]"
    >
      <ul className="m-0 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 p-0">
        {summary.entries.map(({ group, value }, index) => (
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
              <span className="font-mono">{value ?? pending}</span>
            </span>
          </li>
        ))}
        {summary.total && (
          <li className="flex list-none items-center gap-3">
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              {copy.groups.totalLabel}
              <span className="font-mono">
                {summary.total.value === null ? pending : format.format(summary.total.value)}
              </span>
            </span>
          </li>
        )}
      </ul>
    </section>
  )
}
