import type { CardNote } from '@sprintkit/shared'
import { MAX_CARD_NOTE_LABEL_LENGTH, MAX_CARD_NOTE_URL_LENGTH } from '@sprintkit/shared'
import { AlertCircle, Link2, Pencil, Plus, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useCardNoteHighlight } from '../../hooks/use-card-note-highlight.ts'
import { useCopy } from '../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../hooks/use-dismiss-on-outside.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import {
  type CardNoteDraftProblem,
  cardNoteHostOf,
  cardNoteLabelOf,
  validateCardNoteDraft,
} from '../../lib/card-note.ts'
import { Button } from '../ui/button.tsx'

const FIELD_CLASSES =
  'h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-base text-foreground placeholder:text-muted-foreground'

interface CardNoteStripProps {
  note: CardNote | null
  isFacilitator: boolean
  onSave: (note: CardNote | null) => void
}

export function CardNoteStrip({ note, isFacilitator, onSave }: CardNoteStripProps) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  const { highlighted, changeCount } = useCardNoteHighlight(note, calm)
  const rootRef = useRef<HTMLDivElement>(null)
  const fieldId = useId()
  const [open, setOpen] = useState(false)
  const [label, setLabel] = useState('')
  const [url, setUrl] = useState('')
  const [problem, setProblem] = useState<CardNoteDraftProblem | null>(null)
  const urlFieldRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const editing = open && isFacilitator
  const close = useCallback(() => {
    setOpen(false)
    triggerRef.current?.focus()
  }, [])
  useDismissOnOutside(editing, close, rootRef)
  useEffect(() => {
    if (editing) urlFieldRef.current?.focus()
  }, [editing])

  function toggleEditor() {
    if (open) {
      close()
      return
    }
    setLabel(note?.label ?? '')
    setUrl(note?.url ?? '')
    setProblem(null)
    setOpen(true)
  }

  function save() {
    const found = validateCardNoteDraft(label, url)
    setProblem(found)
    if (found) return
    onSave({ label: label.trim(), url: url.trim() })
    close()
  }

  const announcement =
    changeCount === 0
      ? ''
      : note
        ? copy.cardNote.updated(cardNoteLabelOf(note))
        : copy.cardNote.cleared

  return (
    // Always reserved, even empty for guests, so publishing a link never moves the table.
    <div
      ref={rootRef}
      className="flex h-9 min-w-0 items-center pointer-coarse:h-11 min-[800px]:relative"
    >
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {note ? (
        <div
          className={`flex h-full max-w-full min-w-0 items-center gap-2 rounded-md border border-border bg-surface px-3 ${highlighted ? 'card-note-flash' : ''}`}
        >
          <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="shrink-0 font-mono text-xs text-muted-foreground max-[479px]:sr-only @max-[26rem]:sr-only">
            {copy.cardNote.title}
          </span>
          <a
            href={note.url}
            target="_blank"
            rel="noopener noreferrer"
            title={note.url}
            className="min-w-0 truncate text-[0.8125rem] font-medium underline underline-offset-2"
          >
            {cardNoteLabelOf(note)}
          </a>
          {note.label !== '' && cardNoteHostOf(note) && (
            <span className="shrink-0 font-mono text-xs text-muted-foreground max-[479px]:sr-only @max-[26rem]:sr-only">
              {cardNoteHostOf(note)}
            </span>
          )}
          {isFacilitator && (
            <div className="ml-auto flex shrink-0">
              <Button
                variant="ghost"
                size="icon"
                aria-label={copy.cardNote.edit}
                title={copy.cardNote.edit}
                aria-expanded={open}
                ref={triggerRef}
                onClick={toggleEditor}
              >
                <Pencil className="size-4" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={copy.cardNote.clear}
                title={copy.cardNote.clear}
                onClick={() => {
                  setOpen(false)
                  onSave(null)
                }}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      ) : (
        isFacilitator && (
          <Button
            variant="outline"
            className="pointer-coarse:min-w-11"
            aria-label={copy.cardNote.add}
            title={copy.cardNote.add}
            aria-expanded={open}
            ref={triggerRef}
            onClick={toggleEditor}
          >
            <Plus className="size-4" aria-hidden="true" />
            <span className="max-[479px]:sr-only">{copy.cardNote.addShort}</span>
          </Button>
        )
      )}
      {editing && (
        <form
          noValidate
          className="absolute top-full left-0 z-30 mt-1 flex w-[min(24rem,calc(100vw-3rem))] flex-col gap-3 rounded-md border border-border bg-surface p-3 shadow-small-card"
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <div>
            <label htmlFor={`${fieldId}-url`} className="mb-1 block text-[0.8125rem] font-medium">
              {copy.cardNote.linkLabel}
            </label>
            <input
              id={`${fieldId}-url`}
              ref={urlFieldRef}
              type="url"
              inputMode="url"
              autoComplete="off"
              value={url}
              maxLength={MAX_CARD_NOTE_URL_LENGTH}
              placeholder="https://"
              aria-invalid={problem ? true : undefined}
              aria-describedby={problem ? `${fieldId}-problem` : undefined}
              onChange={(event) => setUrl(event.target.value)}
              className={FIELD_CLASSES}
            />
          </div>
          <div>
            <label htmlFor={`${fieldId}-name`} className="mb-1 block text-[0.8125rem] font-medium">
              {copy.cardNote.nameLabel}
            </label>
            <input
              id={`${fieldId}-name`}
              autoComplete="off"
              value={label}
              maxLength={MAX_CARD_NOTE_LABEL_LENGTH}
              placeholder={copy.cardNote.namePlaceholder}
              onChange={(event) => setLabel(event.target.value)}
              className={FIELD_CLASSES}
            />
          </div>
          {problem && (
            <p
              id={`${fieldId}-problem`}
              role="alert"
              className="flex items-center gap-2 text-[0.8125rem] text-danger"
            >
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              {copy.cardNote.problems[problem]}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              {copy.cardNote.cancel}
            </Button>
            <Button variant="primary" type="submit">
              {copy.cardNote.save}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
