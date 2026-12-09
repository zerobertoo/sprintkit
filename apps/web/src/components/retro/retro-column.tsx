import {
  MAX_RETRO_CARD_LENGTH,
  type RetroCardView,
  type RetroColumnDef,
  type RetroColumnTone,
  type RetroDraftView,
  type RetroStage,
  type RetroStickerKind,
  rankRetroCards,
} from '@sprintkit/shared'
import { Lightbulb, Plus, Sprout, TriangleAlert } from 'lucide-react'
import { createElement, type FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { createDebouncer } from '../../lib/debounce.ts'
import { Button } from '../ui/button.tsx'
import { RetroCard } from './retro-card.tsx'
import { RetroDraftCard } from './retro-draft-card.tsx'

const DRAFT_SYNC_DELAY_MS = 250

export const TONE_ICON = { positive: Sprout, negative: TriangleAlert, neutral: Lightbulb }
export const TONE_BADGE: Record<RetroColumnTone, string> = {
  positive: 'bg-note-green text-note-ink',
  negative: 'bg-note-yellow text-note-ink',
  neutral: 'bg-accent text-primary',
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
  // The canvas draws the cards itself, so its columns keep only the heading and the place to write.
  composerOnly?: boolean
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
  composerOnly = false,
}: RetroColumnProps) {
  const copy = useCopy()
  const [text, setText] = useState('')
  const [anonymous, setAnonymous] = useState(true)
  const title = column.title
  // Your own draft is the input above, so only other people's show as cards.
  const othersDrafts = drafts.filter((draft) => !draft.mine)
  // Once the votes are in, the list leads with what the team cared about most; the canvas keeps its own positions.
  const listedCards = stage === 'summary' || stage === 'discussing' ? rankRetroCards(cards) : cards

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
  }

  return (
    <section
      aria-labelledby={`retro-${column.id}`}
      className="min-w-0 not-first:mt-8 not-first:border-t not-first:border-dashed not-first:border-table-ring not-first:pt-8 min-[800px]:px-6 min-[800px]:first:pl-0 min-[800px]:last:pr-0 min-[800px]:not-first:mt-0 min-[800px]:not-first:border-t-0 min-[800px]:not-first:border-l min-[800px]:not-first:pt-0"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2
          id={`retro-${column.id}`}
          className="flex items-center gap-2 font-serif text-2xl leading-tight"
        >
          <span
            className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full ${TONE_BADGE[column.tone]}`}
            title={copy.retro.columnTone[column.tone]}
          >
            {createElement(TONE_ICON[column.tone], { className: 'size-4', 'aria-hidden': true })}
            <span className="sr-only">{copy.retro.columnTone[column.tone]}</span>
          </span>
          {title}
        </h2>
        <span className="font-mono text-xs text-muted-foreground">
          {copy.retro.cardsCount(cards.length)}
        </span>
      </div>

      {stage === 'writing' && (
        <form className="mt-4 flex flex-col gap-2" onSubmit={handleSubmit}>
          <textarea
            value={text}
            rows={2}
            onChange={(event) =>
              changeText(event.target.value.replace(/\s*\n\s*/g, ' '), anonymous)
            }
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                handleSubmit(event)
              } else if (event.key === 'Escape' && text) {
                changeText('', anonymous)
              }
            }}
            maxLength={MAX_RETRO_CARD_LENGTH}
            placeholder={copy.retro.addPlaceholder}
            aria-label={copy.retro.addLabel(title)}
            autoComplete="off"
            className="w-full resize-none rounded-md border border-border-strong bg-surface px-4 py-3 text-base text-foreground placeholder:text-muted-foreground"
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
              className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-[0.8125rem] ${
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
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-muted-foreground">
                {copy.retro.charactersLeft(MAX_RETRO_CARD_LENGTH - text.length)}
              </span>
              <Button type="submit" variant="outline" disabled={!text.trim()}>
                <Plus className="size-4" aria-hidden="true" />
                {copy.retro.add}
              </Button>
            </div>
          </div>
        </form>
      )}

      {composerOnly ? null : cards.length === 0 && othersDrafts.length === 0 ? (
        <p className="mt-4 text-[0.8125rem] text-muted-foreground">{copy.retro.emptyColumn}</p>
      ) : (
        <ul className="m-0 mt-4 flex flex-col gap-3 p-0">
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
      )}
    </section>
  )
}
