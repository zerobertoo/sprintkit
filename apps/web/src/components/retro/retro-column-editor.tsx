import {
  MAX_RETRO_COLUMN_TITLE_LENGTH,
  MAX_RETRO_COLUMNS,
  RETRO_COLUMN_TONES,
  type RetroColumnDef,
  type RetroColumnTone,
} from '@sprintkit/shared'
import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import {
  canAddRetroColumn,
  canMoveRetroColumn,
  canRemoveRetroColumn,
  removalNeedsConfirmation,
} from '../../lib/retro-column-editing.ts'
import { Button } from '../ui/button.tsx'

interface RetroColumnEditorProps {
  columns: RetroColumnDef[]
  cardCountByColumn: Record<string, number>
  onAdd: (title: string) => void
  onRename: (columnId: string, title: string) => void
  onMove: (columnId: string, toIndex: number) => void
  onRemove: (columnId: string) => void
  onSetTone: (columnId: string, tone: RetroColumnTone) => void
}

export function RetroColumnEditor({
  columns,
  cardCountByColumn,
  onAdd,
  onRename,
  onMove,
  onRemove,
  onSetTone,
}: RetroColumnEditorProps) {
  const copy = useCopy()
  const [newTitle, setNewTitle] = useState('')
  const [confirmingRemovalOf, setConfirmingRemovalOf] = useState<string | null>(null)

  function submitNewColumn() {
    const title = newTitle.trim()
    if (!title || !canAddRetroColumn(columns.length)) return
    onAdd(title)
    setNewTitle('')
  }

  function requestRemoval(column: RetroColumnDef) {
    if (removalNeedsConfirmation(cardCountByColumn[column.id] ?? 0)) {
      setConfirmingRemovalOf(column.id)
      return
    }
    onRemove(column.id)
  }

  return (
    <div className="mt-4 rounded-md border border-border-strong bg-surface p-4">
      <ul className="m-0 flex flex-col gap-3 p-0">
        {columns.map((column, index) => {
          const cardCount = cardCountByColumn[column.id] ?? 0
          return (
            <li key={column.id} className="flex list-none flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  defaultValue={column.title}
                  key={column.title}
                  maxLength={MAX_RETRO_COLUMN_TITLE_LENGTH}
                  aria-label={copy.retro.columnTitleLabel(index + 1)}
                  autoComplete="off"
                  onBlur={(event) => {
                    const title = event.target.value.trim()
                    if (!title) event.target.value = column.title
                    else if (title !== column.title) onRename(column.id, title)
                  }}
                  className="h-11 min-w-0 flex-1 rounded-md border border-border-strong bg-surface px-3 text-base text-foreground"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={copy.retro.moveColumnEarlier(column.title)}
                  disabled={!canMoveRetroColumn(index, columns.length, 'earlier')}
                  onClick={() => onMove(column.id, index - 1)}
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={copy.retro.moveColumnLater(column.title)}
                  disabled={!canMoveRetroColumn(index, columns.length, 'later')}
                  onClick={() => onMove(column.id, index + 1)}
                >
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={copy.retro.removeColumn(column.title)}
                  disabled={!canRemoveRetroColumn(columns.length)}
                  onClick={() => requestRemoval(column)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
              <fieldset className="m-0 inline-flex w-fit overflow-hidden rounded-md border border-border-strong p-0">
                <legend className="sr-only">{copy.retro.columnTone.label(column.title)}</legend>
                {RETRO_COLUMN_TONES.map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    aria-pressed={column.tone === tone}
                    onClick={() => column.tone !== tone && onSetTone(column.id, tone)}
                    className={`h-9 cursor-pointer px-3 text-[0.8125rem] ${
                      column.tone === tone
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-surface text-foreground hover:bg-accent'
                    }`}
                  >
                    {copy.retro.columnTone[tone]}
                  </button>
                ))}
              </fieldset>
              {confirmingRemovalOf === column.id && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-foreground"
                >
                  <span>{copy.retro.confirmRemoveColumn(cardCount)}</span>
                  <Button
                    variant="primary"
                    onClick={() => {
                      setConfirmingRemovalOf(null)
                      onRemove(column.id)
                    }}
                  >
                    {copy.retro.confirmRemove}
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirmingRemovalOf(null)}>
                    {copy.retro.keepColumn}
                  </Button>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <form
        className="mt-4 flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          submitNewColumn()
        }}
      >
        <input
          value={newTitle}
          onChange={(event) => setNewTitle(event.target.value)}
          maxLength={MAX_RETRO_COLUMN_TITLE_LENGTH}
          aria-label={copy.retro.addColumn}
          placeholder={copy.retro.addColumn}
          autoComplete="off"
          disabled={!canAddRetroColumn(columns.length)}
          className="h-11 min-w-0 flex-1 rounded-md border border-border-strong bg-surface px-3 text-base text-foreground placeholder:text-muted-foreground disabled:opacity-60"
        />
        <Button
          type="submit"
          variant="outline"
          disabled={!newTitle.trim() || !canAddRetroColumn(columns.length)}
        >
          <Plus className="size-4" aria-hidden="true" />
          {copy.retro.addColumn}
        </Button>
      </form>
      {!canAddRetroColumn(columns.length) && (
        <p className="mt-2 text-[0.8125rem] text-muted-foreground">
          {copy.retro.columnLimitReached(MAX_RETRO_COLUMNS)}
        </p>
      )}
    </div>
  )
}
