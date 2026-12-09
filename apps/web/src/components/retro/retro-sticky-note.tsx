import { RETRO_STICKER_KINDS, type RetroCardView, type RetroStickerKind } from '@sprintkit/shared'
import { ThumbsUp } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useCallback, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../hooks/use-dismiss-on-outside.ts'
import { topReactions } from '../../lib/retro-reactions.ts'
import { canVoteOn } from '../../lib/retro-votes.ts'
import { RetroCard } from './retro-card.tsx'
import { StickerIcon } from './sticker-icons.tsx'

type RetroCardActions = Omit<Parameters<typeof RetroCard>[0], 'card'>

interface RetroStickyNoteProps extends RetroCardActions {
  card: RetroCardView
  columnIndex: number
}

const NOTE_TONES = [
  'bg-note-green text-note-ink',
  'bg-note-yellow text-note-ink',
  'bg-note-pink text-note-ink',
  'bg-note-blue text-note-ink',
]

export function RetroStickyNote({ card, columnIndex, ...actions }: RetroStickyNoteProps) {
  const copy = useCopy()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  useDismissOnOutside(open, close, rootRef)
  const reducedMotion = useReducedMotion() ?? false
  const { shown, hidden } = topReactions(card.stickers, 3)
  const isMine = (kind: RetroStickerKind) =>
    card.stickers.find((entry) => entry.kind === kind)?.mine

  return (
    <div ref={rootRef} className="group/note relative size-full">
      <button
        type="button"
        aria-expanded={open}
        aria-label={copy.retro.openNote(card.text)}
        onClick={() => setOpen(!open)}
        className={`flex size-full cursor-pointer flex-col justify-between overflow-hidden rounded-sm p-2 text-left shadow-small-card ${
          NOTE_TONES[columnIndex % NOTE_TONES.length]
        } ${card.voted ? 'outline-2 outline-primary' : ''}`}
      >
        <span className="mt-2 line-clamp-4 break-words pr-9 text-[0.8125rem] leading-snug">
          {card.text}
        </span>
        <span className="flex items-center justify-between gap-1 pr-2 font-mono text-xs">
          <span className="truncate">{card.authorName ?? copy.retro.noAuthor}</span>
          {shown.length > 0 && (
            <span aria-hidden="true" className="flex shrink-0 items-center gap-1">
              {shown.map(({ kind, count }) => (
                <motion.span
                  key={`${kind}-${count}`}
                  initial={reducedMotion ? false : { scale: 1.45 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 16 }}
                  className="inline-flex items-center gap-0.5"
                >
                  <StickerIcon kind={kind} className="size-3.5" />
                  {count}
                </motion.span>
              ))}
              {hidden > 0 && <span>+{hidden}</span>}
            </span>
          )}
        </span>
      </button>
      {actions.stage === 'voting' ? (
        <button
          type="button"
          aria-pressed={card.voted}
          aria-label={card.voted ? copy.retro.unvoteFor(card.text) : copy.retro.voteFor(card.text)}
          title={canVoteOn(card, actions.votesRemaining) ? undefined : copy.retro.noVotesLeft}
          disabled={!canVoteOn(card, actions.votesRemaining)}
          onClick={() => actions.onVote(card.id, !card.voted)}
          className={`absolute top-1 right-1 z-10 inline-flex h-7 min-w-7 cursor-pointer items-center justify-center gap-1 rounded-full border px-2 font-mono text-xs disabled:cursor-not-allowed disabled:opacity-50 ${
            card.voted
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border-strong bg-surface text-foreground'
          }`}
        >
          <ThumbsUp className="size-3.5" aria-hidden="true" />
          {card.voteCount}
        </button>
      ) : (
        card.voteCount > 0 && (
          <span className="absolute top-1 right-1 z-10 inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-full border border-border-strong bg-surface px-2 font-mono text-xs text-foreground">
            <ThumbsUp className="size-3.5" aria-hidden="true" />
            {card.voteCount}
            <span className="sr-only">{copy.retro.votesOf(card.voteCount)}</span>
          </span>
        )
      )}
      {/* The top padding bridges the gap to the note, so the pointer never leaves the hover area on its way down. */}
      <div className="pointer-events-none absolute top-full left-0 z-20 pt-1.5 opacity-0 focus-within:pointer-events-auto focus-within:opacity-100 group-hover/note:pointer-events-auto group-hover/note:opacity-100 motion-safe:-translate-y-1 motion-safe:transition-[opacity,translate] motion-safe:duration-150 motion-safe:ease-out motion-safe:focus-within:translate-y-0 motion-safe:group-hover/note:translate-y-0">
        <fieldset className="m-0 flex w-max max-w-[16rem] flex-wrap gap-0.5 rounded-2xl border border-border bg-surface p-0.5 shadow-small-card">
          <legend className="sr-only">{copy.retro.stickers}</legend>
          {RETRO_STICKER_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={isMine(kind) ?? false}
              aria-label={copy.retro.stickerNames[kind]}
              title={copy.retro.stickerNames[kind]}
              onClick={() => actions.onSetSticker(card.id, kind, !isMine(kind))}
              className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-full hover:bg-accent motion-safe:transition-transform motion-safe:hover:scale-125 motion-safe:active:scale-95 ${
                isMine(kind) ? 'bg-accent text-primary' : ''
              }`}
            >
              <StickerIcon kind={kind} className="size-4" />
            </button>
          ))}
        </fieldset>
      </div>
      {open && (
        <ul className="absolute top-0 left-0 z-40 m-0 w-72 max-w-[80vw] p-0">
          <RetroCard card={card} {...actions} />
        </ul>
      )}
    </div>
  )
}
