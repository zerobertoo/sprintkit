import type { PokerRoomView } from '@sprintkit/shared'
import { Eye, Lock, LockOpen, RotateCcw, Users } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useNarrowScreen } from '../../hooks/use-narrow-screen.ts'
import type { ExtremeCards } from '../../lib/round.ts'
import {
  COMPACT_SEATS_FROM,
  MAX_SEATS_AROUND_TABLE_ON_DESKTOP,
  requiredTableLayoutWidth,
  type SeatSide,
  seatsBySide,
} from '../../lib/seat-layout.ts'
import { Button } from '../ui/button.tsx'
import { type ExtremeKind, Seat } from './seat.tsx'
import { TimerDisplay, TimerPicker } from './timer-controls.tsx'

// Width in CSS pixels normalized to a 16px root, so it compares with the rem-based seat sizes.
function useMeasuredWidth(): [(element: HTMLElement | null) => void, number | null] {
  const [width, setWidth] = useState<number | null>(null)
  const observerRef = useRef<ResizeObserver | null>(null)
  const measureRef = useCallback((element: HTMLElement | null) => {
    observerRef.current?.disconnect()
    observerRef.current = null
    if (!element) return
    const update = (pixels: number) => {
      const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
      setWidth(Math.round((pixels * 16) / (rootFontSize || 16)))
    }
    // Measured on attach (before paint) so the first frame already uses the right layout.
    update(element.getBoundingClientRect().width)
    const observer = new ResizeObserver(([entry]) => {
      if (entry) update(entry.contentRect.width)
    })
    observer.observe(element)
    observerRef.current = observer
  }, [])
  return [measureRef, width]
}

interface RoomTableProps {
  view: PokerRoomView
  revealed: boolean
  countdown: number | null
  consensus: boolean
  extremes: ExtremeCards | null
  onReveal: () => void
  onReset: () => void
  onStartTimer: (seconds: number) => void
  onStopTimer: () => void
  onTransferFacilitator: (participantId: string) => void
  onRemoveParticipant: (participantId: string) => void
  onSetLocked: (locked: boolean) => void
  onRegenerateAvatar: () => void
}

function extremeKindOf(vote: string | undefined, extremes: ExtremeCards | null): ExtremeKind {
  if (!vote || !extremes) return null
  if (vote === extremes.lowest) return 'lowest'
  if (vote === extremes.highest) return 'highest'
  return null
}

function TableCenter({
  view,
  revealed,
  countdown,
  consensus,
  onReveal,
  onReset,
  onStartTimer,
  onStopTimer,
  onSetLocked,
}: Omit<
  RoomTableProps,
  'extremes' | 'onTransferFacilitator' | 'onRemoveParticipant' | 'onRegenerateAvatar'
>) {
  const copy = useCopy()
  const reduced = useReducedMotion()
  const isFacilitator = view.viewerId === view.facilitatorId
  const connectedCount = view.participants.filter((participant) => participant.connected).length
  const votedCount = view.participants.filter(
    (participant) => participant.connected && participant.hasVoted,
  ).length
  const nobodyVoted = view.participants.every((participant) => !participant.hasVoted)

  if (countdown !== null) {
    return (
      <AnimatePresence mode="wait">
        <motion.div
          key={countdown}
          className="font-serif text-7xl leading-none text-primary"
          initial={{ opacity: 0, scale: reduced ? 1 : 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: reduced ? 1 : 1.15 }}
          transition={{ duration: 0.15 }}
          role="status"
        >
          {countdown}
        </motion.div>
      </AnimatePresence>
    )
  }

  return (
    <div className="z-10 flex flex-col items-center text-center">
      <h2 className="font-serif text-2xl leading-tight">
        {revealed ? (
          consensus ? (
            <span className="text-primary">{copy.room.consensus}</span>
          ) : (
            copy.room.divergence
          )
        ) : (
          copy.room.tableTitleVoting
        )}
      </h2>
      <p
        className="mt-2 flex items-center justify-center gap-2 font-mono text-xs text-muted-foreground"
        aria-live="polite"
      >
        <Users className="size-3.5" aria-hidden="true" />
        {copy.room.votedCount(votedCount, connectedCount)}
      </p>
      <div className="mt-3 flex h-[1.875rem] items-center">
        {view.timer && <TimerDisplay timer={view.timer} />}
      </div>
      {isFacilitator && view.phase === 'voting' && (
        <div className="mt-3">
          <TimerPicker running={view.timer !== null} onStart={onStartTimer} onStop={onStopTimer} />
        </div>
      )}
      <div className="mt-4">
        {isFacilitator ? (
          view.phase === 'revealed' ? (
            <Button variant="primary" onClick={onReset}>
              <RotateCcw className="size-4" aria-hidden="true" />
              {copy.room.newRound}
            </Button>
          ) : (
            <Button variant="primary" onClick={onReveal} disabled={nobodyVoted}>
              <Eye className="size-4" aria-hidden="true" />
              {nobodyVoted ? copy.room.waitingForVotes : copy.room.reveal}
            </Button>
          )
        ) : (
          <p className="text-[0.8125rem] text-muted-foreground">
            {copy.room.waitingForFacilitator}
          </p>
        )}
      </div>
      {isFacilitator ? (
        <button
          type="button"
          onClick={() => onSetLocked(!view.locked)}
          aria-pressed={view.locked}
          className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-3 text-[0.8125rem] text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          {view.locked ? (
            <LockOpen className="size-4" aria-hidden="true" />
          ) : (
            <Lock className="size-4" aria-hidden="true" />
          )}
          {view.locked ? copy.lock.unlock : copy.lock.lock}
        </button>
      ) : (
        view.locked && (
          <p className="mt-3 flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <Lock className="size-3.5" aria-hidden="true" />
            {copy.lock.lockedNote}
          </p>
        )
      )}
    </div>
  )
}

export function RoomTable({
  view,
  revealed,
  countdown,
  consensus,
  extremes,
  onReveal,
  onReset,
  onStartTimer,
  onStopTimer,
  onTransferFacilitator,
  onRemoveParticipant,
  onSetLocked,
  onRegenerateAvatar,
}: RoomTableProps) {
  const narrow = useNarrowScreen()
  const [measureRef, layoutWidth] = useMeasuredWidth()
  const votes = view.phase === 'revealed' ? view.votes : {}
  const viewerFirst = [
    ...view.participants.filter((participant) => participant.id === view.viewerId),
    ...view.participants.filter((participant) => participant.id !== view.viewerId),
  ]
  const compact = viewerFirst.length >= COMPACT_SEATS_FROM
  const extremesVisible = revealed && !consensus ? extremes : null
  const center = (
    <TableCenter
      view={view}
      revealed={revealed}
      countdown={countdown}
      consensus={consensus}
      onReveal={onReveal}
      onReset={onReset}
      onStartTimer={onStartTimer}
      onStopTimer={onStopTimer}
      onSetLocked={onSetLocked}
    />
  )

  const renderSeat = (
    participant: (typeof viewerFirst)[number],
    index: number,
    side: SeatSide = 'bottom',
  ) => (
    <Seat
      participant={participant}
      index={index}
      side={side}
      compact={compact}
      isViewer={participant.id === view.viewerId}
      isFacilitator={participant.id === view.facilitatorId}
      vote={votes[participant.id]}
      revealed={revealed}
      extreme={extremeKindOf(votes[participant.id], extremesVisible)}
      onRegenerateAvatar={participant.id === view.viewerId ? onRegenerateAvatar : undefined}
      onMakeFacilitator={
        view.viewerId === view.facilitatorId &&
        participant.id !== view.viewerId &&
        participant.connected
          ? () => onTransferFacilitator(participant.id)
          : undefined
      }
      onRemove={
        view.viewerId === view.facilitatorId && participant.id !== view.viewerId
          ? () => onRemoveParticipant(participant.id)
          : undefined
      }
    />
  )

  const ringClasses = consensus && revealed ? 'outline-2 outline-offset-4 outline-primary' : ''

  const sides = seatsBySide(viewerFirst.length)
  const fitsAroundTable =
    !narrow &&
    viewerFirst.length <= MAX_SEATS_AROUND_TABLE_ON_DESKTOP &&
    (layoutWidth === null || requiredTableLayoutWidth(sides, compact) <= layoutWidth)

  if (!fitsAroundTable) {
    return (
      <div ref={measureRef} className="w-full">
        <div className={`table-surface relative rounded-[2rem] px-4 py-8 ${ringClasses}`}>
          <div className="relative z-10 flex justify-center pb-8">{center}</div>
          <ul className="relative z-10 m-0 grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] justify-items-center gap-x-2 gap-y-6 p-0">
            {viewerFirst.map((participant, index) => (
              <li key={participant.id} className="list-none">
                {renderSeat(participant, index)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    )
  }

  const renderSide = (side: SeatSide, className: string) => (
    <ul className={`m-0 flex list-none gap-x-3 gap-y-2 p-0 ${className}`}>
      {sides[side].map((index) => {
        const participant = viewerFirst[index]
        if (!participant) return null
        return (
          <li key={participant.id} className="list-none">
            {renderSeat(participant, index, side)}
          </li>
        )
      })}
    </ul>
  )

  return (
    <div ref={measureRef} className="w-full">
      <div className="mx-auto grid w-fit max-w-full grid-cols-[auto_minmax(14rem,max-content)_auto] items-center justify-center gap-x-4 gap-y-3">
        {renderSide('top', 'col-start-2 items-end justify-evenly')}
        {renderSide('left', 'col-start-1 row-start-2 flex-col items-end justify-center')}
        <div
          className={`table-surface col-start-2 row-start-2 flex min-h-[17rem] min-w-[26rem] items-center justify-center self-stretch px-6 py-8 ${ringClasses} ${
            sides.left.length > 1 ? 'rounded-[4rem]' : 'rounded-[125px]'
          }`}
        >
          {center}
        </div>
        {renderSide('right', 'col-start-3 row-start-2 flex-col items-start justify-center')}
        {renderSide('bottom', 'col-start-2 row-start-3 items-start justify-evenly')}
      </div>
    </div>
  )
}
