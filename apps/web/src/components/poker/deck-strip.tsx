import {
  type Deck,
  type ErrorCode,
  PHASE,
  type Phase,
  type ReactionKind,
  type SignalKind,
} from '@sprintkit/shared'
import { motion } from 'motion/react'
import { type RefObject, useEffect, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { useNarrowScreen } from '../../hooks/use-narrow-screen.ts'
import { shortcutLabelOf, useVoteShortcuts } from '../../hooks/use-vote-shortcuts.ts'
import {
  DECK_ACCESS_BY_TURN_STATE,
  VIEWER_TURN_STATE,
  type ViewerTurnState,
} from '../../lib/group-turn.ts'
import { PlayingCard } from './playing-card.tsx'
import { ReactionPopover } from './reaction-popover.tsx'
import { ThrowAimBar } from './throw-aim-bar.tsx'

interface DeckStripProps {
  deck: Deck
  cards: readonly string[]
  phase: Phase
  turnState: ViewerTurnState
  // Visible while the viewer cannot vote now (not their turn, no turn open, observer).
  turnNotice: string | null
  selected: string | null
  onVote: (card: string | null) => void
  reactionsEnabled: boolean
  throwsEnabled: boolean
  signal: SignalKind | null
  isFacilitator: boolean
  onReact: (kind: ReactionKind) => Promise<ErrorCode | 'NETWORK' | null>
  onSignal: (signal: SignalKind | null) => void
  onToggleReactions: (enabled: boolean) => void
  onToggleThrows: (enabled: boolean) => void
}

// Lets the page's scroll padding match the pinned deck, so a focused control is never left underneath it.
function useReserveScrollSpace(sectionRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const section = sectionRef.current
    if (!section) return
    const root = document.documentElement
    const update = () => root.style.setProperty('--deck-height', `${section.offsetHeight}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(section)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--deck-height')
    }
  }, [sectionRef])
}

export function DeckStrip({
  deck,
  cards,
  phase,
  turnState,
  turnNotice,
  selected,
  onVote,
  reactionsEnabled,
  throwsEnabled,
  signal,
  isFacilitator,
  onReact,
  onSignal,
  onToggleReactions,
  onToggleThrows,
}: DeckStripProps) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  const narrow = useNarrowScreen()
  const sectionRef = useRef<HTMLElement>(null)
  const [reopened, setReopened] = useState(false)
  const open = phase === PHASE.voting
  const { cardsVisible, cardsEnabled } = DECK_ACCESS_BY_TURN_STATE[turnState]
  const inGroupRoom = turnState !== VIEWER_TURN_STATE.noGroups
  // On a phone a cast vote folds the deck, so the table gets the screen back; "Change vote" opens it again.
  const folded = open && narrow && selected !== null && !reopened
  useVoteShortcuts(cards, selected, open && cardsEnabled, onVote)
  useReserveScrollSpace(sectionRef)

  useEffect(() => {
    if (selected === null || !open) setReopened(false)
  }, [selected, open])

  const inVoteRow = !(open && !cardsEnabled && turnNotice)
  const yourVote = (
    <span className="flex items-baseline gap-2 text-xs text-muted-foreground">
      {open ? copy.deck.yourVote : `${copy.deck.closed}. ${copy.deck.yourVote}`}
      <strong className="min-w-6 font-mono text-sm text-primary">
        {selected ?? copy.deck.noVote}
      </strong>
    </span>
  )
  const changeVoteButton = folded && (
    <button
      type="button"
      onClick={() => setReopened(true)}
      className="min-h-11 cursor-pointer rounded-md px-3 text-[0.8125rem] font-medium text-primary hover:bg-accent"
    >
      {copy.deck.changeVote}
    </button>
  )

  const heading = (
    <div className="relative flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1 px-11 min-[480px]:px-12">
      <div className="absolute -top-5 right-0 min-[480px]:top-1/2 min-[480px]:-translate-y-1/2">
        <ReactionPopover
          reactionsEnabled={reactionsEnabled}
          throwsEnabled={throwsEnabled}
          signal={signal}
          isFacilitator={isFacilitator}
          onReact={onReact}
          onSignal={onSignal}
          onToggleReactions={onToggleReactions}
          onToggleThrows={onToggleThrows}
        />
      </div>
      <h2 id="deck-title" className="text-[0.9375rem] font-semibold">
        {copy.deck.title}
      </h2>
      <span className="hidden font-mono text-xs text-muted-foreground min-[480px]:inline">
        {copy.deckNames[deck]} · {copy.deck.cardsCount(cards.length)}
      </span>
      {open && !cardsEnabled && turnNotice ? (
        <span
          data-turn-notice
          className="basis-full text-center text-[0.8125rem] font-medium text-foreground min-[480px]:h-6 min-[480px]:truncate max-[479px]:min-h-11"
        >
          {turnNotice}
        </span>
      ) : inGroupRoom ? (
        <div
          className={`flex basis-full items-center justify-center gap-3 max-[479px]:min-h-11 ${folded ? 'min-[480px]:min-h-11' : 'min-[480px]:h-6'}`}
        >
          {yourVote}
          {changeVoteButton}
        </div>
      ) : (
        yourVote
      )}
      {!(inGroupRoom && inVoteRow) && changeVoteButton}
    </div>
  )

  // After the reveal the cards are no use: they go away and give the room back to the results.
  return (
    <section
      ref={sectionRef}
      className="sticky bottom-0 z-30 order-last mt-auto max-h-[45svh] overflow-y-auto border-t border-border bg-background pt-5 min-[480px]:pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
      aria-labelledby="deck-title"
    >
      <ThrowAimBar />
      {heading}
      {open && !folded && cardsVisible && (
        <ul className="m-0 mx-auto mt-3 flex max-w-[22rem] flex-wrap items-end justify-center gap-x-1.5 gap-y-2 p-0 min-[800px]:max-w-none min-[800px]:gap-2.5">
          {cards.map((card, index) => {
            const chosen = selected === card
            const key = shortcutLabelOf(cards, index)
            return (
              <li key={card} className="list-none">
                <motion.div
                  animate={{ y: chosen ? -12 : 0 }}
                  whileHover={
                    calm || !cardsEnabled
                      ? {}
                      : { y: -18, rotateZ: index < cards.length / 2 ? -3 : 3 }
                  }
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                >
                  <button
                    type="button"
                    aria-label={chosen ? copy.deck.removeVote(card) : copy.deck.vote(card)}
                    aria-pressed={chosen}
                    disabled={!cardsEnabled}
                    aria-keyshortcuts={key ?? undefined}
                    onClick={() => onVote(chosen ? null : card)}
                    className={`relative block h-16 w-11 cursor-pointer rounded-md p-0 disabled:cursor-not-allowed disabled:opacity-50 min-[800px]:h-[5.6875rem] min-[800px]:w-[3.9375rem] ${
                      chosen
                        ? 'shadow-card outline-2 outline-offset-2 outline-primary'
                        : 'shadow-small-card'
                    }`}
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
      )}
    </section>
  )
}
