import type { ParticipantView } from '@sprintkit/shared'
import { Check, Crown, Shuffle, UserX, WifiOff } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCopy } from '../../hooks/use-copy.ts'
import type { Copy } from '../../lib/i18n/en.ts'
import type { SeatSide } from '../../lib/seat-layout.ts'
import { Avatar } from '../ui/avatar.tsx'
import { PlayingCard } from './playing-card.tsx'

export type ExtremeKind = 'lowest' | 'highest' | null

const SIDE_LAYOUT: Record<SeatSide, string> = {
  bottom: 'flex-col',
  top: 'flex-col-reverse',
  left: 'flex-row-reverse',
  right: 'flex-row',
}

const SEAT_ACTION_CLASSES =
  'inline-flex size-11 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground'

interface SeatProps {
  participant: ParticipantView
  index: number
  side?: SeatSide
  compact?: boolean
  // Puts the vote card next to the avatar instead of reserving a row for it above or below.
  cardBesideAvatar?: boolean
  isViewer: boolean
  isFacilitator: boolean
  vote: string | undefined
  revealed: boolean
  extreme: ExtremeKind
  // Set only on the viewer's own seat.
  onRegenerateAvatar?: () => void
  // Set only for the facilitator, on someone else who is connected.
  onMakeFacilitator?: () => void
  // Set only for the facilitator, on anyone else, connected or not.
  onRemove?: () => void
}

const FACE_HIDDEN = { backfaceVisibility: 'hidden' } as const

function statusOf(participant: ParticipantView, copy: Copy): string {
  if (!participant.connected) return copy.seat.disconnected
  return participant.hasVoted ? copy.seat.voted : copy.seat.thinking
}

function SeatCard({
  vote,
  revealed,
  index,
  extreme,
  isViewer,
}: Pick<SeatProps, 'vote' | 'revealed' | 'index' | 'extreme' | 'isViewer'>) {
  const reduced = useReducedMotion()

  return (
    <motion.div
      className="relative h-14 w-10 rounded-sm"
      style={{
        perspective: 700,
        outline: extreme ? '2px solid var(--olive)' : undefined,
        outlineOffset: 1,
      }}
      initial={{ opacity: 0, y: reduced ? 0 : isViewer ? 120 : 10, scale: reduced ? 1 : 0.7 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        x: extreme && revealed && !reduced ? [0, -3, 3, -3, 3, 0] : 0,
      }}
      exit={{ opacity: 0, y: reduced ? 0 : 75, rotate: reduced ? 0 : 35, scale: 0.5 }}
      transition={{
        type: 'spring',
        stiffness: 190,
        damping: 19,
        x: { type: 'tween', duration: 0.45, delay: index * 0.1 + 0.55 },
      }}
    >
      <motion.div
        className="relative size-full shadow-small-card"
        style={{ transformStyle: 'preserve-3d', borderRadius: 4 }}
        initial={false}
        animate={{ rotateY: revealed ? 180 : 0 }}
        transition={{ duration: reduced ? 0 : 0.5, delay: revealed && !reduced ? index * 0.1 : 0 }}
      >
        <div className="absolute inset-0" style={FACE_HIDDEN}>
          <PlayingCard back size="seat" />
        </div>
        <div className="absolute inset-0" style={{ ...FACE_HIDDEN, transform: 'rotateY(180deg)' }}>
          {vote ? <PlayingCard value={vote} size="seat" /> : <PlayingCard back size="seat" />}
        </div>
      </motion.div>
    </motion.div>
  )
}

export function Seat({
  participant,
  index,
  side = 'bottom',
  compact = false,
  cardBesideAvatar = false,
  isViewer,
  isFacilitator,
  vote,
  revealed,
  extreme,
  onRegenerateAvatar,
  onMakeFacilitator,
  onRemove,
}: SeatProps) {
  const copy = useCopy()
  const reduced = useReducedMotion()
  const tag = extreme ? copy.seat[extreme] : isFacilitator ? copy.seat.facilitator : null
  const showCard = participant.hasVoted

  const cardSlot = (
    <div
      className={
        cardBesideAvatar
          ? 'absolute top-[-0.75rem] right-[calc(50%+1.75rem)] flex h-14 w-10 items-end'
          : 'flex h-14 w-10 shrink-0 items-end'
      }
    >
      <AnimatePresence initial={false}>
        {showCard && (
          <SeatCard
            key="vote"
            vote={vote}
            revealed={revealed}
            index={index}
            extreme={extreme}
            isViewer={isViewer}
          />
        )}
      </AnimatePresence>
    </div>
  )

  return (
    <motion.div
      className={`seat flex items-center gap-2 text-center ${SIDE_LAYOUT[side]}`}
      initial={{ opacity: 0, y: reduced ? 0 : 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: reduced ? 0 : index * 0.08 }}
    >
      {!cardBesideAvatar && cardSlot}
      <div className={`relative flex flex-col items-center ${compact ? 'w-24' : 'w-28'}`}>
        {cardBesideAvatar && cardSlot}
        <div className="relative size-11">
          {onRegenerateAvatar ? (
            <button
              type="button"
              onClick={onRegenerateAvatar}
              aria-label={copy.seat.newFace}
              title={copy.seat.newFaceHint}
              className="group relative size-11 cursor-pointer rounded-full"
            >
              <Avatar
                seed={participant.avatarSeed}
                size="medium"
                dimmed={!participant.connected}
                className="transition-transform group-hover:scale-105"
              />
              <span className="absolute -bottom-1 -left-1 grid size-5 place-items-center rounded-full border-2 border-background bg-surface text-muted-foreground group-hover:text-foreground">
                <Shuffle className="size-2.5" aria-hidden="true" />
              </span>
            </button>
          ) : (
            <Avatar seed={participant.avatarSeed} size="medium" dimmed={!participant.connected} />
          )}
          {participant.hasVoted && (
            <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground">
              <Check className="size-3" strokeWidth={3} aria-hidden="true" />
            </span>
          )}
        </div>
        <span className="mt-1 max-w-full truncate text-[0.8125rem] font-medium">
          {participant.name}
          {isViewer && (
            <span className="font-normal text-muted-foreground"> ({copy.seat.you})</span>
          )}
        </span>
        <span
          className={`flex items-center gap-1 font-mono text-xs ${
            participant.connected && participant.hasVoted ? 'text-primary' : 'text-muted-foreground'
          }`}
        >
          {!participant.connected && <WifiOff className="size-3" aria-hidden="true" />}
          {statusOf(participant, copy)}
        </span>
        {tag && <span className="font-mono text-xs text-olive">{tag}</span>}
        {(onMakeFacilitator || onRemove) && (
          <div className="seat-actions flex items-center">
            {onMakeFacilitator && (
              <button
                type="button"
                onClick={onMakeFacilitator}
                aria-label={copy.seat.makeFacilitatorFor(participant.name)}
                title={copy.seat.makeFacilitator}
                className={SEAT_ACTION_CLASSES}
              >
                <Crown className="size-3.5" aria-hidden="true" />
              </button>
            )}
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                aria-label={copy.seat.removeFor(participant.name)}
                title={copy.seat.remove}
                className={SEAT_ACTION_CLASSES}
              >
                <UserX className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {revealed && vote && <span className="sr-only">{`${participant.name}: ${vote}`}</span>}
      </div>
    </motion.div>
  )
}
