import NumberFlow from '@number-flow/react'
import { COFFEE_CARD, deckIsNumeric, type RevealedRoomView } from '@sprintkit/shared'
import { Coffee } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { useCopy, useLanguage } from '../../hooks/use-copy.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { describeVerdict } from '../../lib/describe-verdict.ts'
import { groupColorOf } from '../../lib/group-palette.ts'
import { activeGroup } from '../../lib/group-turn.ts'

interface ResultsPanelProps {
  view: RevealedRoomView | null
  revealed: boolean
}

export function Stat({ label, value }: { label: string; value: number | null }) {
  const copy = useCopy()
  const language = useLanguage()
  const { calm } = useMotionLevel()
  return (
    <div className="flex items-baseline gap-3">
      <span className="w-16 text-[0.8125rem] text-muted-foreground">{label}</span>
      <span className="font-serif text-3xl leading-none">
        {value === null ? (
          copy.deck.noVote
        ) : (
          <NumberFlow
            value={value}
            animated={!calm}
            locales={language}
            format={{ maximumFractionDigits: 1 }}
          />
        )}
      </span>
    </div>
  )
}

// The status node stays mounted while empty: screen readers announce changes to a live region, not one that appears already filled.
export function VerdictAnnouncement({ view }: { view: RevealedRoomView | null }) {
  const copy = useCopy()
  const verdict = view ? describeVerdict(view, copy) : null
  const turnGroup = view ? activeGroup(view) : null
  return (
    <p role="status" className="sr-only">
      {verdict
        ? `${turnGroup ? `${copy.groups.resultsFor(turnGroup.name)}. ` : ''}${verdict.title}. ${verdict.detail}`
        : ''}
    </p>
  )
}

// Past this many, two columns keep the reveal from pushing the page into a scroll.
const MAX_BARS_IN_ONE_COLUMN = 5

export function ResultDistribution({
  view,
  columns = false,
}: {
  view: RevealedRoomView
  // Only for a panel as wide as the page: the 3D drawer has no room for two.
  columns?: boolean
}) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  const total = Object.keys(view.votes).length
  const mostVotes = Math.max(...view.results.distribution.map((entry) => entry.count), 0)
  const mostVoted = view.results.distribution.filter((entry) => entry.count === mostVotes)
  // A tie has no mode: highlighting every bar would stop meaning anything.
  const modeCard = mostVoted.length === 1 ? mostVoted[0]?.card : null
  // Every row is its own grid, so they widen together or the bars stop lining up.
  const rowColumns = view.results.distribution.some((entry) => entry.card.length > 3)
    ? 'grid-cols-[4rem_1fr_1.5rem]'
    : 'grid-cols-[2rem_1fr_1.5rem]'
  return (
    <div>
      <h3 className="mb-1 text-[0.8125rem] font-medium">{copy.results.distribution}</h3>
      <ul
        className={`m-0 p-0 ${columns && view.results.distribution.length > MAX_BARS_IN_ONE_COLUMN ? 'min-[800px]:columns-2 min-[800px]:gap-x-8' : ''}`}
      >
        {view.results.distribution.map((entry, index) => (
          <li
            key={entry.card}
            className={`grid break-inside-avoid pt-2 list-none ${rowColumns} items-center gap-3 font-mono text-xs`}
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
                className={`block h-full origin-left rounded-sm ${entry.card === modeCard ? 'bg-primary' : 'bg-border-strong'}`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: entry.count / Math.max(total, 1) }}
                transition={{
                  duration: calm ? 0 : 0.6,
                  delay: calm ? 0 : 0.8 + index * 0.08,
                }}
              />
            </span>
            <NumberFlow value={entry.count} animated={!calm} />
          </li>
        ))}
      </ul>
    </div>
  )
}

// Shown only after the reveal, under the table: before that there is nothing to say, so it takes no room.
// The verdict itself (title and sentence) is on the table; here are only the numbers behind it.
export function ResultsPanel({ view, revealed }: ResultsPanelProps) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  const panelRef = useRef<HTMLElement>(null)
  const shown = view !== null && revealed
  const verdict = shown ? describeVerdict(view, copy) : null
  const turnGroup = shown ? activeGroup(view) : null

  // On a phone the numbers land below the fold: bring them into view once, after the cards flip.
  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(
      () =>
        panelRef.current?.scrollIntoView({
          block: 'nearest',
          behavior: calm ? 'auto' : 'smooth',
        }),
      900,
    )
    return () => clearTimeout(timer)
  }, [shown, calm])

  const announcement = <VerdictAnnouncement view={shown ? view : null} />
  if (!shown || !verdict) return announcement

  const numeric = deckIsNumeric(view.cards)

  return (
    <>
      {announcement}
      <motion.aside
        ref={panelRef}
        className={`mx-auto grid w-full items-center gap-x-16 gap-y-6 pb-4 ${
          numeric ? 'max-w-3xl min-[800px]:grid-cols-[auto_1fr]' : 'max-w-md'
        }`}
        initial={{ opacity: 0, y: calm ? 0 : 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: calm ? 0 : 0.6, duration: 0.4 }}
      >
        {turnGroup && (
          <p className="col-span-full m-0 flex items-center justify-center gap-2 text-[0.9375rem] font-medium">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: groupColorOf(view.groups, turnGroup.id) ?? undefined }}
            />
            {copy.groups.resultsFor(turnGroup.name)}
          </p>
        )}
        {numeric && (
          <div className="grid gap-3">
            <Stat label={copy.results.average} value={view.results.average} />
            <Stat label={copy.results.median} value={view.results.median} />
          </div>
        )}
        <ResultDistribution view={view} columns />
      </motion.aside>
    </>
  )
}
