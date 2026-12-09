import type {
  RetroCardView,
  RetroColumnTone,
  RetroStage,
  RetroStickerKind,
} from '@sprintkit/shared'
import { MAX_RETRO_CARD_LENGTH, RETRO_STAGE_RULES } from '@sprintkit/shared'
import { Eye, EyeOff, Pencil, ThumbsUp, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { canVoteOn } from '../../lib/retro-votes.ts'
import { Button } from '../ui/button.tsx'
import { RetroStickerStrip } from './retro-sticker-strip.tsx'

const TONE_ACCENT: Record<RetroColumnTone, string> = {
  positive: 'border-t-primary',
  negative: 'border-t-peach',
  neutral: 'border-t-olive',
}

interface RetroCardProps {
  card: RetroCardView
  tone?: RetroColumnTone
  stage: RetroStage
  votesRemaining: number
  canModerate: boolean
  onEdit: (cardId: string, text: string) => void
  onDelete: (cardId: string) => void
  onVote: (cardId: string, voted: boolean) => void
  onSetVisibility: (cardId: string, anonymous: boolean) => void
  onSetSticker: (cardId: string, kind: RetroStickerKind, on: boolean) => void
}

export function RetroCard({
  card,
  tone = 'neutral',
  stage,
  votesRemaining,
  canModerate,
  onEdit,
  onDelete,
  onVote,
  onSetVisibility,
  onSetSticker,
}: RetroCardProps) {
  const copy = useCopy()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(card.text)
  const rules = RETRO_STAGE_RULES[stage]

  function save() {
    const text = draft.trim()
    if (text && text !== card.text) onEdit(card.id, text)
    setEditing(false)
  }

  return (
    <li
      className={`list-none rounded-sm border border-t-[3px] border-border bg-surface px-3.5 pt-3.5 pb-2.5 shadow-[0_3px_9px_rgb(26_43_32/0.05)] ${TONE_ACCENT[tone]} ${
        card.voted ? 'outline-1 outline-primary' : ''
      }`}
    >
      {editing ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={MAX_RETRO_CARD_LENGTH}
            aria-label={copy.retro.editFor(card.text)}
            className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-base text-foreground"
          />
          <div className="flex gap-2">
            <Button type="submit" variant="primary">
              {copy.retro.save}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(card.text)
                setEditing(false)
              }}
            >
              {copy.retro.cancel}
            </Button>
          </div>
        </form>
      ) : (
        <p className="break-words text-[0.8125rem] leading-[1.65]">{card.text}</p>
      )}

      <div className="relative mt-3 flex min-h-7 flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="flex min-w-0 items-center gap-1.5 font-mono text-xs text-muted-foreground">
          <span
            aria-hidden="true"
            className={`size-[7px] shrink-0 rounded-full ${card.authorName ? 'bg-primary' : 'bg-avatar-peach'}`}
          />
          <span className="truncate">{card.authorName ?? copy.retro.noAuthor}</span>
          {card.mine && <span>({copy.retro.mine})</span>}
        </p>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-0.5">
          <RetroStickerStrip
            stickers={card.stickers}
            onSet={(kind, on) => onSetSticker(card.id, kind, on)}
          />
          {card.mine && (
            <Button
              variant="ghost"
              size="icon"
              aria-pressed={card.authorName !== null}
              aria-label={copy.retro.nameOnCard}
              title={copy.retro.nameOnCard}
              onClick={() => onSetVisibility(card.id, card.authorName !== null)}
            >
              {card.authorName !== null ? (
                <Eye className="size-4" aria-hidden="true" />
              ) : (
                <EyeOff className="size-4" aria-hidden="true" />
              )}
            </Button>
          )}
          {rules.canAuthorCards && !editing && card.mine && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={copy.retro.editFor(card.text)}
              title={copy.retro.edit}
              onClick={() => {
                setDraft(card.text)
                setEditing(true)
              }}
            >
              <Pencil className="size-4" aria-hidden="true" />
            </Button>
          )}
          {rules.canAuthorCards && !editing && (card.mine || canModerate) && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={copy.retro.deleteFor(card.text)}
              title={copy.retro.delete}
              onClick={() => onDelete(card.id)}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          )}
          {rules.canVote ? (
            <button
              type="button"
              aria-pressed={card.voted}
              aria-label={
                card.voted ? copy.retro.unvoteFor(card.text) : copy.retro.voteFor(card.text)
              }
              disabled={!canVoteOn(card, votesRemaining)}
              title={!canVoteOn(card, votesRemaining) ? copy.retro.noVotesLeft : undefined}
              onClick={() => onVote(card.id, !card.voted)}
              className={`ml-1 inline-flex h-7 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-2 font-mono text-xs disabled:cursor-not-allowed disabled:opacity-55 ${
                card.voted
                  ? 'border-primary bg-accent text-primary'
                  : 'border-border text-muted-foreground hover:border-primary hover:text-primary'
              }`}
            >
              <ThumbsUp className="size-3" aria-hidden="true" />
              {card.voteCount}
            </button>
          ) : (
            rules.showsVotes && (
              <span
                className="ml-1 inline-flex h-7 min-w-11 items-center justify-center gap-1.5 rounded-full border border-border px-2 font-mono text-xs text-muted-foreground"
                aria-live="polite"
              >
                <ThumbsUp className="size-3" aria-hidden="true" />
                {card.voteCount}
                <span className="sr-only">{copy.retro.votesOf(card.voteCount)}</span>
              </span>
            )
          )}
        </div>
      </div>
    </li>
  )
}
