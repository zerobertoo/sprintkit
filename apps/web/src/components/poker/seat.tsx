import type { ParticipantView, RoomGroup } from '@sprintkit/shared'
import { Check, Crown, Shuffle, User, WifiOff } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { breathingDelayFor } from '../../lib/ambient-life.ts'
import { REVEAL_FLIP_SPRING, revealStaggerSeconds } from '../../lib/effects/reveal-flip.ts'
import type { Copy } from '../../lib/i18n/en.ts'
import { MOTION } from '../../lib/motion/tokens.ts'
import type { Bubble } from '../../lib/reaction-bubbles.ts'
import type { SeatSide } from '../../lib/seat-layout.ts'
import { voteWasChanged } from '../../lib/vote-change.ts'
import { Avatar } from '../ui/avatar.tsx'
import { AimTargetOverlay } from './aim-target-overlay.tsx'
import { PlayingCard } from './playing-card.tsx'
import { ReactionBubbles } from './reaction-bubbles.tsx'
import { SeatMenu } from './seat-menu.tsx'
import { SignalBadge } from './signal-badge.tsx'

export type ExtremeKind = 'lowest' | 'highest' | null

export const SEAT_PRESENTATION = { full: 'full', compact: 'compact' } as const
export type SeatPresentation = (typeof SEAT_PRESENTATION)[keyof typeof SEAT_PRESENTATION]

interface SeatProps {
  participant: ParticipantView
  index: number
  // Seats on the left of the table hold the card on the right of the avatar, toward the table; all others on the left.
  side?: SeatSide
  // The compact one is the avatar with a name chip, for the 3D table; the rest of the seat's text stays for screen readers.
  presentation?: SeatPresentation
  compact?: boolean
  // True for a moment after the person joined or came back, so the avatar waves once.
  justArrived?: boolean
  // Breathing and the vote hop; the table decides, so every seat stops together.
  ambient?: boolean
  waiting?: boolean
  // Set only in a room with groups: the label next to the name. A null color means no group.
  groupBadge?: { name: string; color: string | null }
  // False for those who are not in the turn; their vote state does not count at the table.
  inTurn?: boolean
  seatCount?: number
  // The viewer's own pick, so swapping cards can be shown on the table even though the vote stays hidden.
  ownVote?: string | null
  bubbles?: readonly Bubble[]
  onBubbleDone?: (id: string) => void
  // Set only on someone else's seat while the viewer is aiming a throw.
  aim?: { label: string; disabled: boolean; onAim: () => void }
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
  moveToGroup?: {
    groups: RoomGroup[]
    groupId: string | null
    onMove: (groupId: string | null) => void
  }
}

const FACE_HIDDEN = { backfaceVisibility: 'hidden' } as const

// True for a moment after the vote lands; a seat that already voted on arrival does not hop.
function useHopOnVote(hasVoted: boolean, enabled: boolean): boolean {
  const previous = useRef(hasVoted)
  // Outside the effect's cleanup, so a re-render or a vote flipping back cannot cancel the reset and leave the seat hopping.
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [hopped, setHopped] = useState(false)
  useEffect(() => {
    const justVoted = hasVoted && !previous.current
    previous.current = hasVoted
    if (!justVoted || !enabled) return
    setHopped(true)
    if (resetTimer.current) clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => setHopped(false), 600)
  }, [hasVoted, enabled])
  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current)
    },
    [],
  )
  return hopped
}

// Counts how many times the viewer swapped one card for another, so the table card can come in again.
function useVoteSwapCount(ownVote: string | null): number {
  const previous = useRef(ownVote)
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (voteWasChanged(previous.current, ownVote)) setCount((current) => current + 1)
    previous.current = ownVote
  }, [ownVote])
  return count
}

function statusOf(participant: ParticipantView, inTurn: boolean, copy: Copy): string {
  if (!participant.connected) return copy.seat.disconnected
  if (!inTurn) return participant.groupId === null ? copy.groups.observer : copy.groups.notInTurn
  return participant.hasVoted ? copy.seat.voted : copy.seat.thinking
}

function SeatCard({
  vote,
  revealed,
  index,
  extreme,
  isViewer,
  seatCount,
  swapCount,
}: Pick<SeatProps, 'vote' | 'revealed' | 'index' | 'extreme' | 'isViewer' | 'seatCount'> & {
  swapCount: number
}) {
  const { calm } = useMotionLevel()
  const flipDelaySeconds = revealStaggerSeconds(index, seatCount ?? 1)

  return (
    <motion.div
      className="relative h-14 w-10 rounded-sm"
      style={{
        perspective: 700,
        outline: extreme ? '2px solid var(--olive)' : undefined,
        outlineOffset: 1,
      }}
      initial={{ opacity: 0, y: calm ? 0 : isViewer ? 120 : 10, scale: calm ? 1 : 0.7 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        x: extreme && revealed && !calm ? [0, -3, 3, -3, 3, 0] : 0,
      }}
      exit={{ opacity: 0, y: calm ? 0 : 75, rotate: calm ? 0 : 35, scale: 0.5 }}
      transition={{
        type: 'spring',
        stiffness: 190,
        damping: 19,
        x: { type: 'tween', duration: 0.45, delay: flipDelaySeconds + 0.55 },
      }}
    >
      <motion.div
        key={swapCount}
        className="relative size-full shadow-small-card"
        style={{ transformStyle: 'preserve-3d', borderRadius: 4 }}
        initial={swapCount > 0 && !calm ? { y: 60, opacity: 0, scale: 0.8 } : false}
        animate={{
          y: 0,
          opacity: 1,
          rotateY: revealed ? 180 : 0,
          scale: revealed && !calm ? [1, 1.08, 1] : 1,
        }}
        transition={
          calm
            ? { duration: 0 }
            : {
                rotateY: { ...REVEAL_FLIP_SPRING, delay: revealed ? flipDelaySeconds : 0 },
                scale: { duration: 0.5, delay: revealed ? flipDelaySeconds + 0.15 : 0 },
              }
        }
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
  presentation = SEAT_PRESENTATION.full,
  compact = false,
  justArrived = false,
  ambient = false,
  waiting = false,
  groupBadge,
  inTurn = true,
  seatCount = 1,
  ownVote = null,
  bubbles = [],
  onBubbleDone = () => {},
  aim,
  isViewer,
  isFacilitator,
  vote,
  revealed,
  extreme,
  onRegenerateAvatar,
  onMakeFacilitator,
  onRemove,
  moveToGroup,
}: SeatProps) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  const showCard = participant.hasVoted && inTurn
  const swapCount = useVoteSwapCount(ownVote)
  const chipOnly = presentation === SEAT_PRESENTATION.compact
  const statusText = statusOf(participant, inTurn, copy)

  // Out of the flow, so a seat is as tall with or without a vote and nothing shifts when the cards land.
  const cardSlot = chipOnly ? null : (
    <div
      className={`absolute top-[-0.75rem] flex h-14 w-10 items-end ${
        side === 'left' ? 'left-[calc(50%+1.75rem)]' : 'right-[calc(50%+1.75rem)]'
      }`}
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
            seatCount={seatCount}
            swapCount={swapCount}
          />
        )}
      </AnimatePresence>
    </div>
  )

  const hopped = useHopOnVote(participant.hasVoted, ambient)

  const avatar = (
    <motion.span
      className="block rounded-full"
      animate={{
        rotate: justArrived && !calm ? [0, -14, 12, -8, 0] : 0,
        y: hopped ? [0, -7, 0] : 0,
      }}
      transition={{ duration: hopped ? 0.45 : 0.9 }}
    >
      <span
        className={`block rounded-full ${ambient ? 'ambient-breathe' : ''} ${waiting ? 'seat-waiting' : ''}`}
        style={ambient ? { animationDelay: `-${breathingDelayFor(index, seatCount)}s` } : undefined}
      >
        <Avatar
          seed={participant.avatarSeed}
          size="medium"
          dimmed={!participant.connected}
          className={onRegenerateAvatar ? 'transition-transform group-hover:scale-105' : undefined}
        />
      </span>
    </motion.span>
  )

  return (
    <motion.div
      className="seat flex items-center text-center"
      initial={{ opacity: 0, y: calm ? 0 : 15, scale: calm ? 1 : 0.85 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        calm ? { duration: MOTION.duration.fade } : { ...MOTION.spring.pop, delay: index * 0.08 }
      }
    >
      <div
        className={`relative flex flex-col items-center ${chipOnly ? 'w-[5.5rem] pt-1' : compact ? 'w-24' : 'w-28'}`}
      >
        {cardSlot}
        {aim && <AimTargetOverlay {...aim} />}
        <div className="relative size-11" data-participant-id={participant.id}>
          <ReactionBubbles bubbles={bubbles} onDone={onBubbleDone} />
          {onRegenerateAvatar ? (
            <button
              type="button"
              onClick={onRegenerateAvatar}
              aria-label={copy.seat.newFace}
              title={copy.seat.newFaceHint}
              className="group relative size-11 cursor-pointer rounded-full"
            >
              {avatar}
              <span className="absolute -bottom-1 -left-1 grid size-5 place-items-center rounded-full border-2 border-background bg-surface text-muted-foreground group-hover:text-foreground">
                <Shuffle className="size-2.5" aria-hidden="true" />
              </span>
            </button>
          ) : onMakeFacilitator || onRemove || moveToGroup ? (
            <SeatMenu
              participantName={participant.name}
              moveToGroup={moveToGroup}
              onMakeFacilitator={onMakeFacilitator}
              onRemove={onRemove}
            >
              {avatar}
            </SeatMenu>
          ) : (
            avatar
          )}
          <SignalBadge signal={participant.signal} />
          {isFacilitator && (
            <span
              className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full border-2 border-background bg-olive text-olive-foreground"
              title={copy.seat.facilitator}
            >
              <Crown className="size-2.5" aria-hidden="true" />
              <span className="sr-only">{copy.seat.facilitator}</span>
            </span>
          )}
          {showCard && (
            <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground">
              <Check className="size-3" strokeWidth={3} aria-hidden="true" />
            </span>
          )}
        </div>
        {chipOnly ? (
          <span
            className={`mt-0.5 flex h-[1.125rem] max-w-full items-center gap-1 rounded-full bg-surface px-2 text-xs leading-none font-medium whitespace-nowrap text-foreground ${
              participant.connected ? '' : 'opacity-70'
            } ${isViewer ? 'ring-1 ring-primary' : ''}`}
            title={`${participant.name}${isViewer ? ` (${copy.seat.you})` : ''}`}
          >
            {!participant.connected && <WifiOff className="size-3 shrink-0" aria-hidden="true" />}
            {isViewer && <User className="size-3 shrink-0" aria-hidden="true" />}
            <span className="truncate">{participant.name}</span>
            {isViewer && <span className="sr-only">({copy.seat.you})</span>}
          </span>
        ) : (
          <span
            className="mt-1 line-clamp-2 max-w-full break-words text-[0.8125rem] leading-tight font-medium"
            title={participant.name}
          >
            {participant.name}
            {isViewer && (
              <span className="font-normal text-on-table-muted"> ({copy.seat.you})</span>
            )}
          </span>
        )}
        {groupBadge && (
          <span
            className="mt-0.5 flex max-w-full items-center justify-center gap-1 text-xs font-medium"
            title={groupBadge.name}
          >
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full border border-current"
              style={{ background: groupBadge.color ?? 'transparent' }}
            />
            <span className="truncate">{groupBadge.name}</span>
          </span>
        )}
        <span
          className={
            chipOnly
              ? 'sr-only'
              : 'mt-0.5 flex max-w-full items-center justify-center gap-1 text-xs'
          }
        >
          <span
            className={`flex items-center gap-1 ${
              participant.connected && showCard ? 'text-on-table-primary' : 'text-on-table-muted'
            }`}
          >
            {!participant.connected && !chipOnly && (
              <WifiOff className="size-3" aria-hidden="true" />
            )}
            {statusText}
          </span>
          {extreme && (
            <span className="font-medium text-on-table-olive">
              <span aria-hidden="true">· </span>
              {copy.seat[extreme]}
            </span>
          )}
        </span>
        {revealed && vote && <span className="sr-only">{`${participant.name}: ${vote}`}</span>}
      </div>
    </motion.div>
  )
}
