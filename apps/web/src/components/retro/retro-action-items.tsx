import {
  type BaseParticipantView,
  MAX_RETRO_ACTION_TEXT_LENGTH,
  type RetroActionItemView,
} from '@sprintkit/shared'
import { Check, Plus, Trash2, UserRound } from 'lucide-react'
import { type ReactNode, useCallback, useId, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../hooks/use-dismiss-on-outside.ts'
import { Avatar } from '../ui/avatar.tsx'
import { Button } from '../ui/button.tsx'

interface RetroActionItemsProps {
  items: RetroActionItemView[]
  participants: BaseParticipantView[]
  canModerate: boolean
  onAdd: (item: { problem: string; action: string; ownerId: string | null }) => void
  onUpdate: (item: {
    id: string
    problem?: string
    action?: string
    ownerId?: string | null
    done?: boolean
  }) => void
  onDelete: (id: string) => void
}

// The header and every row share these columns: done, problem, action, owner and one 44px control.
const TABLE_COLUMNS =
  'min-[800px]:grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1fr)_12rem_2.75rem] min-[800px]:gap-x-3'

const ROW_CLASSES = `grid gap-3 p-3 min-[800px]:items-start ${TABLE_COLUMNS}`

const FIELD_CLASSES =
  'field-sizing-content min-h-11 w-full resize-none rounded-md border border-border bg-background px-3 py-2 text-[0.8125rem] pointer-coarse:text-base placeholder:text-muted-foreground'

// The label shows only on a phone, where there is no header row above the fields; the field keeps its own accessible name.
function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span
        aria-hidden="true"
        className="font-mono text-xs text-muted-foreground uppercase min-[800px]:hidden"
      >
        {label}
      </span>
      {children}
    </div>
  )
}

interface OwnerPickerProps {
  ownerId: string | null
  participants: BaseParticipantView[]
  label: string
  onChange: (ownerId: string | null) => void
}

function OwnerPicker({ ownerId, participants, label, onChange }: OwnerPickerProps) {
  const copy = useCopy()
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  useDismissOnOutside(open, close, rootRef)
  const owner = participants.find(({ id }) => id === ownerId)

  function choose(next: string | null) {
    onChange(next)
    setOpen(false)
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-3 text-left text-[0.8125rem] hover:bg-accent"
      >
        {owner ? (
          <Avatar seed={owner.avatarSeed} className="size-6" />
        ) : (
          <UserRound className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <span className={`min-w-0 truncate ${owner ? '' : 'text-muted-foreground'}`}>
          {owner ? owner.name : copy.retro.actions.noOwner}
        </span>
      </button>
      {open && (
        <fieldset
          id={menuId}
          className="absolute top-full left-0 z-30 m-0 mt-1 flex max-h-64 w-[min(16rem,calc(100vw-2rem))] min-w-0 flex-col gap-1 overflow-y-auto rounded-md border border-border-strong bg-surface p-1 shadow-small-card"
        >
          <legend className="sr-only">{copy.retro.actions.owner}</legend>
          <button
            type="button"
            aria-pressed={ownerId === null}
            onClick={() => choose(null)}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left text-[0.8125rem] hover:bg-accent"
          >
            <UserRound className="size-4 shrink-0" aria-hidden="true" />
            {copy.retro.actions.noOwner}
          </button>
          {participants.map((participant) => (
            <button
              key={participant.id}
              type="button"
              aria-pressed={participant.id === ownerId}
              onClick={() => choose(participant.id)}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left text-[0.8125rem] hover:bg-accent"
            >
              <Avatar seed={participant.avatarSeed} className="size-6" />
              <span className="min-w-0 truncate">{participant.name}</span>
            </button>
          ))}
        </fieldset>
      )}
    </div>
  )
}

interface TextCellProps {
  value: string
  label: string
  placeholder: string
  done: boolean
  onCommit: (value: string) => void
}

// Commits on blur so a half-typed sentence never goes out, and only when it actually changed.
function TextCell({ value, label, placeholder, done, onCommit }: TextCellProps) {
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    setDraft(value)
  }
  return (
    <textarea
      aria-label={label}
      rows={2}
      maxLength={MAX_RETRO_ACTION_TEXT_LENGTH}
      value={draft}
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft.trim() !== value) onCommit(draft)
        else setDraft(value)
      }}
      className={`${FIELD_CLASSES} ${done ? 'text-muted-foreground line-through' : ''}`}
    />
  )
}

function DoneToggle({
  done,
  label,
  onToggle,
}: {
  done: boolean
  label: string
  onToggle: () => void
}) {
  const copy = useCopy()
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={label}
      onClick={onToggle}
      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md pr-3 pl-2 text-[0.8125rem] hover:bg-accent min-[800px]:size-11 min-[800px]:justify-center min-[800px]:p-0"
    >
      <span
        className={`grid size-6 shrink-0 place-items-center rounded-sm border-2 ${
          done
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border-strong bg-background'
        }`}
      >
        {done && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
      </span>
      <span aria-hidden="true" className="min-[800px]:hidden">
        {copy.retro.actions.done}
      </span>
    </button>
  )
}

function ActionItemRow({
  item,
  participants,
  canDelete,
  onUpdate,
  onDelete,
}: {
  item: RetroActionItemView
  participants: BaseParticipantView[]
  canDelete: boolean
  onUpdate: RetroActionItemsProps['onUpdate']
  onDelete: RetroActionItemsProps['onDelete']
}) {
  const copy = useCopy()
  return (
    <li className={ROW_CLASSES}>
      <div className="flex items-center justify-between min-[800px]:contents">
        <DoneToggle
          done={item.done}
          label={copy.retro.actions.markDone(item.action || item.problem)}
          onToggle={() => onUpdate({ id: item.id, done: !item.done })}
        />
        {canDelete ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={copy.retro.actions.remove}
            title={copy.retro.actions.remove}
            onClick={() => onDelete(item.id)}
            className="text-muted-foreground hover:text-danger min-[800px]:order-last"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        ) : (
          <span aria-hidden="true" className="min-[800px]:order-last" />
        )}
      </div>
      <Cell label={copy.retro.actions.problem}>
        <TextCell
          value={item.problem}
          label={copy.retro.actions.problem}
          placeholder={copy.retro.actions.problemPlaceholder}
          done={item.done}
          onCommit={(problem) => onUpdate({ id: item.id, problem })}
        />
      </Cell>
      <Cell label={copy.retro.actions.action}>
        <TextCell
          value={item.action}
          label={copy.retro.actions.action}
          placeholder={copy.retro.actions.actionPlaceholder}
          done={item.done}
          onCommit={(action) => onUpdate({ id: item.id, action })}
        />
      </Cell>
      <Cell label={copy.retro.actions.owner}>
        <OwnerPicker
          ownerId={item.ownerId}
          participants={participants}
          label={copy.retro.actions.owner}
          onChange={(ownerId) => onUpdate({ id: item.id, ownerId })}
        />
      </Cell>
    </li>
  )
}

function NewActionItemRow({
  participants,
  onAdd,
}: Pick<RetroActionItemsProps, 'participants' | 'onAdd'>) {
  const copy = useCopy()
  const [problem, setProblem] = useState('')
  const [action, setAction] = useState('')
  const [ownerId, setOwnerId] = useState<string | null>(null)
  const canAdd = problem.trim().length > 0 || action.trim().length > 0

  function submit() {
    if (!canAdd) return
    onAdd({ problem, action, ownerId })
    setProblem('')
    setAction('')
    setOwnerId(null)
  }

  return (
    <li className={ROW_CLASSES}>
      <span aria-hidden="true" className="hidden min-[800px]:block" />
      <Cell label={copy.retro.actions.problem}>
        <textarea
          aria-label={copy.retro.actions.problem}
          rows={2}
          maxLength={MAX_RETRO_ACTION_TEXT_LENGTH}
          value={problem}
          placeholder={copy.retro.actions.problemPlaceholder}
          onChange={(event) => setProblem(event.target.value)}
          className={FIELD_CLASSES}
        />
      </Cell>
      <Cell label={copy.retro.actions.action}>
        <textarea
          aria-label={copy.retro.actions.action}
          rows={2}
          maxLength={MAX_RETRO_ACTION_TEXT_LENGTH}
          value={action}
          placeholder={copy.retro.actions.actionPlaceholder}
          onChange={(event) => setAction(event.target.value)}
          className={FIELD_CLASSES}
        />
      </Cell>
      <Cell label={copy.retro.actions.owner}>
        <OwnerPicker
          ownerId={ownerId}
          participants={participants}
          label={copy.retro.actions.owner}
          onChange={setOwnerId}
        />
      </Cell>
      <Button
        variant="primary"
        disabled={!canAdd}
        title={copy.retro.actions.add}
        onClick={submit}
        className="min-[800px]:size-11 min-[800px]:px-0"
      >
        <Plus className="size-4" aria-hidden="true" />
        <span className="min-[800px]:sr-only">{copy.retro.actions.add}</span>
      </Button>
    </li>
  )
}

export function RetroActionItems({
  items,
  participants,
  canModerate,
  onAdd,
  onUpdate,
  onDelete,
}: RetroActionItemsProps) {
  const copy = useCopy()
  return (
    <section aria-labelledby="retro-actions-heading" className="mb-8">
      <h2 id="retro-actions-heading" className="font-serif text-2xl leading-tight">
        {copy.retro.actions.heading}
      </h2>
      <p className="mt-1 text-[0.8125rem] text-muted-foreground">{copy.retro.actions.hint}</p>
      <div className="mt-4 rounded-md border border-border bg-surface">
        <div
          aria-hidden="true"
          className={`hidden items-center rounded-t-md border-b border-border bg-muted px-3 py-2 font-mono text-xs text-muted-foreground uppercase min-[800px]:grid ${TABLE_COLUMNS}`}
        >
          <span className="text-center">{copy.retro.actions.done}</span>
          <span>{copy.retro.actions.problem}</span>
          <span>{copy.retro.actions.action}</span>
          <span>{copy.retro.actions.owner}</span>
          <span />
        </div>
        <ul className="m-0 list-none divide-y divide-border p-0">
          {items.length === 0 && (
            <li className="px-4 py-5 text-center text-[0.8125rem] text-muted-foreground">
              {copy.retro.actions.empty}
            </li>
          )}
          {items.map((item) => (
            <ActionItemRow
              key={item.id}
              item={item}
              participants={participants}
              canDelete={item.mine || canModerate}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}
          <NewActionItemRow participants={participants} onAdd={onAdd} />
        </ul>
      </div>
    </section>
  )
}
