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
import { EmptyTableIllustration } from './illustrations.tsx'

interface ResultsPanelProps {
  view: RevealedRoomView | null
  revealed: boolean
}

function EmptyResults() {
  const copy = useCopy()
  return (
    <div className="flex min-h-64 flex-col items-start justify-center">
      <EmptyTableIllustration className="mb-6 h-auto w-40" />
      <h2 className="font-serif text-2xl leading-tight">{copy.results.emptyTitle}</h2>
      <p className="mt-2 text-[0.8125rem] text-muted-foreground">{copy.results.emptyNote}</p>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | null }) {
  const copy = useCopy()
  const language = useLanguage()
  const reduced = useReducedMotion()
  return (
    <div>
      <span className="font-mono text-xs text-muted-foreground">{label}</span>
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
  view: RevealedRoomView | null,
  copy: ReturnType<typeof useCopy>,
): { title: string; detail: string } {
  if (!view || view.results.distribution.length === 0) {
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

export function ResultsPanel({ view, revealed }: ResultsPanelProps) {
  const copy = useCopy()
  const reduced = useReducedMotion()
  const { title: verdictTitle, detail: verdictDetail } = describeVerdict(view, copy)

  return (
    <aside className="border-t border-border py-6 min-[800px]:border-t-0 min-[800px]:border-l min-[800px]:py-0 min-[800px]:pl-8">
      {/* A short, stable announcement: the animated numbers below would be read out digit by digit. */}
      <p role="status" className="sr-only">
        {view && revealed ? `${verdictTitle}. ${verdictDetail}` : ''}
      </p>
      {!view || !revealed ? (
        <EmptyResults />
      ) : (
        <motion.div
          className="grid gap-8 min-[480px]:grid-cols-2 min-[800px]:grid-cols-1"
          initial={{ opacity: 0, y: reduced ? 0 : 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduced ? 0 : 0.6, duration: 0.4 }}
        >
          <div>
            <p className="font-mono text-xs text-muted-foreground">{copy.results.eyebrow}</p>
            <h2 className="mt-3 font-serif text-2xl leading-tight">{verdictTitle}</h2>
            <p className="mt-2 text-[0.8125rem] text-muted-foreground">{verdictDetail}</p>
            {deckIsNumeric(view.cards) && (
              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-4">
                <Stat label={copy.results.average} value={view.results.average} />
                <Stat label={copy.results.median} value={view.results.median} />
              </div>
            )}
          </div>
          <div>
            <h3 className="mb-3 text-[0.8125rem] font-medium">{copy.results.distribution}</h3>
            <ul className="m-0 p-0">
              {view.results.distribution.map((entry, index) => {
                const total = Object.keys(view.votes).length
                return (
                  <li
                    key={entry.card}
                    className="mt-3 grid list-none grid-cols-[2rem_1fr_1.5rem] items-center gap-3 font-mono text-xs"
                    aria-label={`${entry.card === COFFEE_CARD ? copy.results.coffeeBreak : entry.card}: ${copy.results.voteCount(entry.count)}`}
                  >
                    <span aria-hidden="true">
                      {entry.card === COFFEE_CARD ? (
                        <Coffee className="size-4" strokeWidth={1.5} />
                      ) : (
                        entry.card
                      )}
                    </span>
                    <span className="h-2 overflow-hidden rounded-sm bg-muted">
                      <motion.span
                        className={`block h-full origin-left rounded-sm ${index % 2 === 0 ? 'bg-primary' : 'bg-olive'}`}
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
                )
              })}
            </ul>
          </div>
        </motion.div>
      )}
    </aside>
  )
}
