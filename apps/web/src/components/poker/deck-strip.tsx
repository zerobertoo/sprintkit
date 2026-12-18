import type { Deck, Phase } from '@sprintkit/shared'
import { motion, useReducedMotion } from 'motion/react'
import { useCopy } from '../../hooks/use-copy.ts'
import { SHORTCUT_COUNT, useVoteShortcuts } from '../../hooks/use-vote-shortcuts.ts'
import { PlayingCard } from './playing-card.tsx'

interface DeckStripProps {
  deck: Deck
  cards: readonly string[]
  phase: Phase
  selected: string | null
  onVote: (card: string | null) => void
}

export function DeckStrip({ deck, cards, phase, selected, onVote }: DeckStripProps) {
  const copy = useCopy()
  const reduced = useReducedMotion()
  const open = phase === 'voting'
  useVoteShortcuts(cards, selected, open, onVote)

  return (
    <section
      className="z-20 mt-auto border-t border-border bg-background pt-3 pb-4 min-[800px]:sticky min-[800px]:bottom-0 min-[800px]:max-h-[45svh] min-[800px]:overflow-y-auto"
      aria-labelledby="deck-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2 id="deck-title" className="font-mono text-xs uppercase">
            {copy.deck.title}
          </h2>
          <span className="font-mono text-xs text-muted-foreground">
            {copy.deckNames[deck]} · {copy.deck.cardsCount(cards.length)}
          </span>
        </div>
        <span className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
          {copy.deck.yourVote}
          <strong className="min-w-6 text-right text-sm text-primary">
            {selected ?? copy.deck.noVote}
          </strong>
        </span>
      </div>
      {!open && <p className="mt-1 text-[0.8125rem] text-muted-foreground">{copy.deck.closed}</p>}
      {open && (
        <p className="mt-1 hidden text-[0.8125rem] text-muted-foreground [@media(min-width:800px)_and_(min-height:900px)]:block">
          {copy.deck.shortcutHint(Math.min(cards.length, SHORTCUT_COUNT))}
        </p>
      )}
      <ul className="m-0 mx-auto mt-4 flex max-w-[22rem] flex-wrap items-end justify-center gap-x-1.5 gap-y-3 p-0 min-[800px]:max-w-none min-[800px]:gap-2.5">
        {cards.map((card, index) => {
          const chosen = selected === card
          return (
            <li key={card} className="list-none">
              <motion.div
                animate={{ y: chosen ? -12 : 0 }}
                whileHover={
                  open && !reduced ? { y: -18, rotateZ: index < cards.length / 2 ? -3 : 3 } : {}
                }
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              >
                <button
                  type="button"
                  aria-label={chosen ? copy.deck.removeVote(card) : copy.deck.vote(card)}
                  aria-pressed={chosen}
                  disabled={!open}
                  onClick={() => onVote(chosen ? null : card)}
                  className="relative block h-16 w-11 cursor-pointer rounded-md p-0 shadow-small-card disabled:cursor-not-allowed disabled:opacity-70 min-[800px]:h-[5.6875rem] min-[800px]:w-[3.9375rem]"
                >
                  <PlayingCard value={card} size="deck" tone={chosen ? 'primary' : 'paper'} />
                  {chosen && (
                    <span className="absolute -bottom-3 left-1/2 size-1 -translate-x-1/2 rounded-full bg-primary" />
                  )}
                </button>
              </motion.div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
