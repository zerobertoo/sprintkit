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

// Keys 1 to 9 then 0, in the order of the cards (see useVoteShortcuts).
function shortcutKeyOf(index: number): string | null {
  if (index >= SHORTCUT_COUNT) return null
  return String((index + 1) % 10)
}

export function DeckStrip({ deck, cards, phase, selected, onVote }: DeckStripProps) {
  const copy = useCopy()
  const reduced = useReducedMotion()
  const open = phase === 'voting'
  useVoteShortcuts(cards, selected, open, onVote)

  return (
    <section
      className="sticky bottom-0 z-30 mt-auto max-h-[45svh] overflow-y-auto border-t border-border bg-background pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
      aria-labelledby="deck-title"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="deck-title" className="text-[0.9375rem] font-semibold">
          {copy.deck.title}
        </h2>
        <span className="font-mono text-xs text-muted-foreground">
          {copy.deckNames[deck]} · {copy.deck.cardsCount(cards.length)}
        </span>
        <span className="flex items-baseline gap-2 text-xs text-muted-foreground min-[800px]:ml-auto">
          {copy.deck.yourVote}
          <strong className="min-w-6 font-mono text-sm text-primary">
            {selected ?? copy.deck.noVote}
          </strong>
        </span>
      </div>
      {!open && <p className="mt-1 text-[0.8125rem] text-muted-foreground">{copy.deck.closed}</p>}
      <ul className="m-0 mx-auto mt-3 flex max-w-[22rem] flex-wrap items-end justify-center gap-x-1.5 gap-y-2 p-0 min-[800px]:max-w-none min-[800px]:gap-2.5">
        {cards.map((card, index) => {
          const chosen = selected === card
          const key = shortcutKeyOf(index)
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
                  aria-keyshortcuts={key ?? undefined}
                  disabled={!open}
                  onClick={() => onVote(chosen ? null : card)}
                  className="relative block h-16 w-11 cursor-pointer rounded-md p-0 shadow-small-card disabled:cursor-not-allowed disabled:opacity-70 min-[800px]:h-[5.6875rem] min-[800px]:w-[3.9375rem]"
                >
                  <PlayingCard value={card} size="deck" tone={chosen ? 'primary' : 'paper'} />
                </button>
              </motion.div>
              {key && (
                <span
                  aria-hidden="true"
                  className="mt-1 hidden text-center font-mono text-xs text-muted-foreground [@media(pointer:fine)]:block"
                >
                  {key}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
