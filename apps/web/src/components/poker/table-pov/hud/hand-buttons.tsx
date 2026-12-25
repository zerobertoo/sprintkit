import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { useCopy } from '../../../../hooks/use-copy.ts'
import { shortcutLabelOf } from '../../../../hooks/use-vote-shortcuts.ts'
import { HAND_CARD_ASPECT, OFF_STAGE } from '../../../../lib/table-pov/hand-layout.ts'

interface HandButtonsProps {
  cards: readonly string[]
  cardWidth: number
  selected: string | null
  enabled: boolean
  // Why the cards cannot be played right now.
  notice: ReactNode
  onVote: (card: string | null) => void
  onRaise: (index: number | null) => void
  onKeyboardFocus: () => void
  buttons: Map<string, HTMLElement>
}

/** The clickable and readable side of the hand; the 3D cards only draw it. */
export function HandButtons({
  cards,
  cardWidth,
  selected,
  enabled,
  notice,
  onVote,
  onRaise,
  onKeyboardFocus,
  buttons,
}: HandButtonsProps) {
  const copy = useCopy()
  const height = cardWidth * HAND_CARD_ASPECT

  return (
    <>
      {notice && (
        <div
          data-hud-block
          data-turn-notice
          className="pointer-events-none absolute left-1/2 m-0 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full border border-border bg-surface px-4 py-1.5 text-[0.8125rem] font-medium text-foreground shadow-small-card"
          style={{ bottom: height * 0.8 }}
        >
          {notice}
        </div>
      )}
      <ul
        aria-label={copy.deck.title}
        className="pointer-events-none absolute inset-0 m-0 list-none p-0"
      >
        {cards.map((card, index) => {
          const chosen = selected === card
          const key = shortcutLabelOf(cards, index)
          return (
            <li key={card}>
              <button
                ref={(element) => {
                  if (element) buttons.set(card, element)
                  else buttons.delete(card)
                }}
                type="button"
                data-hand-card
                aria-label={chosen ? copy.deck.removeVote(card) : copy.deck.vote(card)}
                aria-pressed={chosen}
                aria-keyshortcuts={key ?? undefined}
                disabled={!enabled}
                onClick={() => onVote(chosen ? null : card)}
                onPointerEnter={() => onRaise(index)}
                onPointerLeave={() => onRaise(null)}
                onFocus={(event) => {
                  onRaise(index)
                  if (event.currentTarget.matches(':focus-visible')) onKeyboardFocus()
                }}
                onBlur={() => onRaise(null)}
                className="pointer-events-auto absolute top-0 left-0 cursor-pointer rounded-md p-0 after:absolute after:inset-x-0 after:top-full after:h-12 disabled:cursor-not-allowed"
                // Off the stage until the first frame places it; React never writes this again.
                style={{ width: cardWidth, height, transform: OFF_STAGE }}
              >
                {chosen && (
                  // Not an outline: that one means focus.
                  <span
                    data-chosen-mark
                    aria-hidden="true"
                    className="absolute -top-2.5 left-1/2 flex size-6 -translate-x-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-small-card"
                  >
                    <Check className="size-4" />
                  </span>
                )}
                {key && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 left-1 hidden rounded bg-surface px-1 font-mono text-xs text-muted-foreground [@media(pointer:fine)]:block"
                  >
                    {key}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
