import {
  MAX_RETRO_CARD_LENGTH,
  RETRO_STAGE_RULES,
  type RetroCardView,
  type RetroColumnDef,
  type RetroColumnTone,
  type RetroDraftView,
  type RetroStage,
  type RetroStickerKind,
  rankRetroCards,
} from '@sprintkit/shared'
import { ArrowRight, ListChecks, MessageCircle, Plus, TrendingUp } from 'lucide-react'
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { createDebouncer } from '../../lib/debounce.ts'
import { Button } from '../ui/button.tsx'
import { RetroCard } from './retro-card.tsx'
import { RetroDraftCard } from './retro-draft-card.tsx'

const DRAFT_SYNC_DELAY_MS = 250

const TONE_ICON = { positive: TrendingUp, negative: MessageCircle, neutral: ListChecks }
const TONE_BADGE: Record<RetroColumnTone, string> = {
  positive: 'bg-accent text-primary',
  negative: 'bg-avatar-peach text-note-ink',
  neutral: 'bg-avatar-olive text-note-ink',
}

interface RetroColumnProps {
  column: RetroColumnDef
  cards: RetroCardView[]
  drafts: RetroDraftView[]
  onDraftChange: (columnId: string, text: string, anonymous: boolean) => void
  onDraftClear: (columnId: string) => void
  stage: RetroStage
  votesRemaining: number
  canModerate: boolean
  onAdd: (columnId: string, text: string, anonymous: boolean) => void
  onEdit: (cardId: string, text: string) => void
  onDelete: (cardId: string) => void
  onVote: (cardId: string, voted: boolean) => void
  onSetVisibility: (cardId: string, anonymous: boolean) => void
  onSetSticker: (cardId: string, kind: RetroStickerKind, on: boolean) => void
}

export function RetroColumnView({
  column,
  cards,
  drafts,
  onDraftChange,
  onDraftClear,
  stage,
  votesRemaining,
  canModerate,
  onAdd,
  onEdit,
  onDelete,
  onVote,
  onSetVisibility,
  onSetSticker,
}: RetroColumnProps) {
  const copy = useCopy()
  const [text, setText] = useState('')
  const [anonymous, setAnonymous] = useState(true)
  const [composing, setComposing] = useState(false)
  const title = column.title
  // Your own draft is the input above, so only other people's show as cards.
  const othersDrafts = drafts.filter((draft) => !draft.mine)
  // Once the votes are in, the list leads with what the team cared about most.
  const rules = RETRO_STAGE_RULES[stage]
  const listedCards = rules.ranksByVotes ? rankRetroCards(cards) : cards

  const syncDraft = useMemo(
    () =>
      createDebouncer(
        (nextText: string, nextAnonymous: boolean) =>
          onDraftChange(column.id, nextText, nextAnonymous),
        DRAFT_SYNC_DELAY_MS,
      ),
    [column.id, onDraftChange],
  )
  const hasUnsentText = useRef(false)
  hasUnsentText.current = text.trim().length > 0

  // Leaving the screen must not leave a half-typed draft showing to everyone; the server drops it on a stage change.
  useEffect(
    () => () => {
      syncDraft.cancel()
      if (hasUnsentText.current) onDraftClear(column.id)
    },
    [syncDraft, onDraftClear, column.id],
  )

  // The server drops drafts when authoring ends, so the local text must go too or it would come back on return.
  useEffect(() => {
    if (rules.canAuthorCards) return
    syncDraft.cancel()
    setText('')
    setComposing(false)
  }, [rules.canAuthorCards, syncDraft])

  function changeText(nextText: string, nextAnonymous: boolean) {
    setText(nextText)
    if (nextText.trim().length === 0) {
      syncDraft.cancel()
      onDraftClear(column.id)
      return
    }
    syncDraft.run(nextText, nextAnonymous)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = text.trim()
    if (!trimmed) return
    // A pending update would bring the draft back right after the card is sent.
    syncDraft.cancel()
    onAdd(column.id, trimmed, anonymous)
    setText('')
    setComposing(false)
  }

  function closeComposer() {
    changeText('', anonymous)
    setComposing(false)
  }

  const Icon = TONE_ICON[column.tone]
  const composerOpen = composing || text.length > 0

  return (
    <section
      aria-labelledby={`retro-${column.id}`}
      className="min-w-0 rounded-[7px] border border-border bg-[color-mix(in_oklch,var(--surface)_65%,var(--background))] p-4"
    >
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <span
          className={`grid size-[34px] shrink-0 place-items-center rounded-full ${TONE_BADGE[column.tone]}`}
          title={copy.retro.columnTone[column.tone]}
        >
          <Icon className="size-[15px]" strokeWidth={1.5} aria-hidden="true" />
          <span className="sr-only">{copy.retro.columnTone[column.tone]}</span>
        </span>
        <div className="min-w-0">
          <h2 id={`retro-${column.id}`} className="font-serif text-lg leading-tight">
            {title}
          </h2>
          <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
            {copy.retro.cardsCount(cards.length)}
          </span>
        </div>
      </div>

      <ul className="m-0 flex flex-col gap-2.5 p-0 pt-3.5">
        {othersDrafts.map((draft) => (
          <RetroDraftCard key={draft.id} draft={draft} />
        ))}
        {listedCards.map((card) => (
          <RetroCard
            key={card.id}
            card={card}
            tone={column.tone}
            stage={stage}
            votesRemaining={votesRemaining}
            canModerate={canModerate}
            onEdit={onEdit}
            onDelete={onDelete}
            onVote={onVote}
            onSetVisibility={onSetVisibility}
            onSetSticker={onSetSticker}
          />
        ))}
      </ul>

      {rules.canAuthorCards &&
        (composerOpen ? (
          <form className="mt-2.5 flex flex-col gap-2" onSubmit={handleSubmit}>
            <textarea
              value={text}
              rows={3}
              // biome-ignore lint/a11y/noAutofocus: the person just asked to write a card here
              autoFocus
              onChange={(event) =>
                changeText(event.target.value.replace(/\s*\n\s*/g, ' '), anonymous)
              }
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  handleSubmit(event)
                } else if (event.key === 'Escape') {
                  closeComposer()
                }
              }}
              maxLength={MAX_RETRO_CARD_LENGTH}
              placeholder={copy.retro.addPlaceholder}
              aria-label={copy.retro.addLabel(title)}
              autoComplete="off"
              className="min-h-22 w-full resize-y rounded-[5px] border border-primary bg-surface px-3 py-2.5 text-[0.875rem] pointer-coarse:text-base leading-relaxed text-foreground placeholder:text-muted-foreground"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={anonymous}
                onClick={() => {
                  setAnonymous(!anonymous)
                  if (text.trim().length > 0) syncDraft.run(text, !anonymous)
                }}
                className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-[0.8125rem] ${
                  anonymous
                    ? 'border-primary bg-accent text-primary'
                    : 'border-border-strong bg-surface text-foreground hover:bg-accent'
                }`}
              >
                <span
                  className={`size-2.5 rounded-full ${anonymous ? 'bg-primary' : 'border border-border-strong'}`}
                  aria-hidden="true"
                />
                <span>{copy.retro.anonymous}</span>
                {!anonymous && (
                  <span className="text-muted-foreground" aria-hidden="true">
                    {copy.retro.anonymousHint}
                  </span>
                )}
              </button>
              <span className="font-mono text-xs text-muted-foreground">
                {copy.retro.charactersLeft(MAX_RETRO_CARD_LENGTH - text.length)}
              </span>
            </div>
            <div className="flex justify-end gap-1">
              <Button type="button" variant="ghost" onClick={closeComposer}>
                {copy.retro.cancel}
              </Button>
              <Button type="submit" variant="primary" disabled={!text.trim()}>
                {copy.retro.add}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setComposing(true)}
            className="mt-2.5 flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border text-[0.8125rem] text-muted-foreground hover:border-primary hover:text-primary"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {copy.retro.addThought}
          </button>
        ))}
    </section>
  )
}
