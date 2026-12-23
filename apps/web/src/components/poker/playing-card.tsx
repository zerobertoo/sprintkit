import { COFFEE_CARD } from '@sprintkit/shared'
import { Club, Coffee } from 'lucide-react'

export type CardSize = 'large' | 'deck' | 'seat' | 'mini'
export type CardTone = 'paper' | 'primary' | 'ochre' | 'accent'

interface PlayingCardProps {
  value?: string
  back?: boolean
  tone?: CardTone
  size?: CardSize
}

const VALUE_CLASSES: Record<CardSize, string> = {
  large: 'font-serif text-[5.4rem] leading-none',
  deck: 'font-mono text-2xl font-medium leading-none',
  seat: 'font-mono text-lg font-medium leading-none',
  mini: 'font-mono text-base font-medium leading-none',
}

// A custom card holds up to 8 characters: they wrap instead of being cut by the narrow card.
const LONG_DECK_VALUE_CLASSES = 'px-0.5 text-center font-mono text-xs font-medium break-all'

const ICON_CLASSES: Record<CardSize, string> = {
  large: 'size-16',
  deck: 'size-6',
  seat: 'size-5',
  mini: 'size-4',
}

interface CardBackLook {
  medallionClassName: string
  clubClassName: string
  dataSize: 'small' | undefined
}

const CARD_BACK_LOOKS: Record<CardSize, CardBackLook> = {
  large: { medallionClassName: 'size-14', clubClassName: 'size-7', dataSize: undefined },
  deck: { medallionClassName: 'size-8', clubClassName: 'size-3', dataSize: undefined },
  seat: { medallionClassName: 'size-5', clubClassName: 'size-3', dataSize: 'small' },
  mini: { medallionClassName: 'size-5', clubClassName: 'size-3', dataSize: undefined },
}

// Purely visual: the buttons and seats that wrap a card carry the accessible label.
export function PlayingCard({
  value = '5',
  back = false,
  tone = 'paper',
  size = 'large',
}: PlayingCardProps) {
  if (back) {
    const look = CARD_BACK_LOOKS[size]
    return (
      <div className="playing-card card-back" data-size={look.dataSize} aria-hidden="true">
        <div className={`card-back-medallion ${look.medallionClassName}`}>
          <Club className={look.clubClassName} strokeWidth={1.4} />
        </div>
      </div>
    )
  }

  return (
    <div className="playing-card" data-tone={tone} aria-hidden="true">
      {size === 'large' && (
        <>
          <span className="absolute top-3 left-3 flex flex-col items-center gap-1 font-mono text-[0.9375rem]">
            {value}
            <Club className="size-2.5" />
          </span>
          <span className="absolute right-3 bottom-3 flex rotate-180 flex-col items-center gap-1 font-mono text-[0.9375rem]">
            {value}
            <Club className="size-2.5" />
          </span>
        </>
      )}
      <span
        className={
          size === 'deck' && value !== COFFEE_CARD && value.length > 3
            ? LONG_DECK_VALUE_CLASSES
            : VALUE_CLASSES[size]
        }
      >
        {value === COFFEE_CARD ? (
          <Coffee className={ICON_CLASSES[size]} strokeWidth={1.5} />
        ) : (
          value
        )}
      </span>
    </div>
  )
}
