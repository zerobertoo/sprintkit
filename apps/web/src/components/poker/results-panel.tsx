import NumberFlow from '@number-flow/react'
import {
  COFFEE_CARD,
  deckIsNumeric,
  easterEggOfRevealedRound,
  type RevealedRoomView,
} from '@sprintkit/shared'
import { Coffee } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useCopy, useLanguage } from '../../hooks/use-copy.ts'

interface ResultsPanelProps {
  view: RevealedRoomView | null
  revealed: boolean
}

function Stat({ label, value }: { label: string; value: number | null }) {
  const copy = useCopy()
  const language = useLanguage()
  const reduced = useReducedMotion()
  return (
    <div>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="mt-1 block font-serif text-3xl">
        {value === null ? (
          copy.deck.noVote
        ) : (
          <NumberFlow
            value={value}
            animated={!reduced}
            locales={language}
            format={{ maximumFractionDigits: 1 }}
          />
        )}
      </span>
    </div>
  )
}

function describeVerdict(
  view: RevealedRoomView,
  copy: ReturnType<typeof useCopy>,
): { title: string; detail: string } {
  if (view.results.distribution.length === 0) {
    return { title: copy.results.noVotes, detail: copy.results.divergenceDetail }
  }

  const easterEgg = easterEggOfRevealedRound(view)
  if (easterEgg === 'nobody-knows') {
    return { title: copy.results.nobodyKnowsTitle, detail: copy.results.nobodyKnowsDetail }
  }
  if (easterEgg === 'unanimous') {
    return { title: copy.room.consensus, detail: copy.results.unanimousDetail }
  }
  if (view.results.consensus) {
    return { title: copy.room.consensus, detail: copy.results.consensusDetail }
  }
  return { title: copy.room.divergence, detail: copy.results.divergenceDetail }
}

// Shown only after the reveal, under the table: before that there is nothing to say, so it takes no room.
export function ResultsPanel({ view, revealed }: ResultsPanelProps) {
  const copy = useCopy()
  const reduced = useReducedMotion()
  const shown = view !== null && revealed
  const verdict = shown ? describeVerdict(view, copy) : null
  // The status node stays mounted while empty: screen readers announce changes to a live region, not one that appears already filled.
  const announcement = (
    <p role="status" className="sr-only">
      {verdict ? `${verdict.title}. ${verdict.detail}` : ''}
    </p>
  )
  if (!shown || !verdict) return announcement

  const verdictDetail = verdict.detail
  const total = Object.keys(view.votes).length
  const mostVotes = Math.max(...view.results.distribution.map((entry) => entry.count), 0)

  return (
    <>
      {announcement}
      <aside className="border-t border-border pt-6">
        <motion.div
          className="grid gap-8 min-[800px]:grid-cols-2"
          initial={{ opacity: 0, y: reduced ? 0 : 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduced ? 0 : 0.6, duration: 0.4 }}
        >
          <div>
            <p className="max-w-[40ch] text-[0.8125rem] text-muted-foreground">{verdictDetail}</p>
            {deckIsNumeric(view.cards) && (
              <div className="mt-4 grid max-w-xs grid-cols-2 gap-4">
                <Stat label={copy.results.average} value={view.results.average} />
                <Stat label={copy.results.median} value={view.results.median} />
              </div>
            )}
          </div>
          <div>
            <h3 className="mb-1 text-[0.8125rem] font-medium">{copy.results.distribution}</h3>
            <ul className="m-0 p-0">
              {view.results.distribution.map((entry, index) => (
                <li
                  key={entry.card}
                  className="mt-2 grid list-none grid-cols-[2rem_1fr_1.5rem] items-center gap-3 font-mono text-xs"
                  aria-label={`${entry.card === COFFEE_CARD ? copy.results.coffeeBreak : entry.card}: ${copy.results.voteCount(entry.count)}`}
                >
                  <span aria-hidden="true">
                    {entry.card === COFFEE_CARD ? (
                      <Coffee className="size-4" strokeWidth={1.5} />
                    ) : (
                      entry.card
                    )}
                  </span>
                  <span className="h-3 overflow-hidden rounded-sm bg-muted">
                    <motion.span
                      className={`block h-full origin-left rounded-sm ${entry.count === mostVotes ? 'bg-primary' : 'bg-border-strong'}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: entry.count / Math.max(total, 1) }}
                      transition={{
                        duration: reduced ? 0 : 0.6,
                        delay: reduced ? 0 : 0.8 + index * 0.08,
                      }}
                    />
                  </span>
                  <NumberFlow value={entry.count} animated={!reduced} />
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      </aside>
    </>
  )
}
