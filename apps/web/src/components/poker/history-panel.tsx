import type { ClosedCardView } from '@sprintkit/shared'
import { History } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { historyLineOf } from '../../lib/group-results.ts'
import { GroupPopover } from './group-popover.tsx'

export function HistoryPanel({ history }: { history: readonly ClosedCardView[] }) {
  const copy = useCopy()
  const lines = history
    .map((closed) => ({
      id: closed.id,
      line: historyLineOf(
        closed,
        copy.groups.historyNoNote,
        copy.groups.unconfirmed,
        copy.groups.pending,
      ),
    }))
    .reverse()

  return (
    <GroupPopover
      triggerLabel={
        <>
          <History className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{copy.groups.historyCount(history.length)}</span>
        </>
      }
      triggerClassName="w-40 justify-center border border-border-strong"
      panelLabel={copy.groups.history}
      panelClassName="w-80"
    >
      {() =>
        lines.length === 0 ? (
          <p className="m-0 p-2 text-[0.8125rem] text-muted-foreground">
            {copy.groups.historyEmpty}
          </p>
        ) : (
          <ul className="m-0 flex max-h-96 list-none flex-col gap-1 overflow-y-auto p-0">
            {lines.map(({ id, line }) => (
              <li key={id} className="flex flex-col gap-0.5 rounded-md px-2 py-2">
                {line.url ? (
                  <a
                    href={line.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="truncate text-[0.8125rem] font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {line.title}
                  </a>
                ) : (
                  <span className="truncate text-[0.8125rem] font-medium">{line.title}</span>
                )}
                <span className="text-[0.8125rem]">
                  {line.parts.join(' + ')}
                  {line.total !== null && (
                    <>
                      {' = '}
                      <span className="font-semibold">
                        {copy.groups.closedCardTotal} {line.total}
                      </span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )
      }
    </GroupPopover>
  )
}
