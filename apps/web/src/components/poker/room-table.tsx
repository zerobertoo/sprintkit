import { hasPhase, PHASE, type PokerRoomView, THROW_AIM } from '@sprintkit/shared'
import { Eye, Lock, LockOpen, RotateCcw, Users } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import {
  type CSSProperties,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useAimThrow } from '../../hooks/use-aim-throw.ts'
import { useArrivals } from '../../hooks/use-arrivals.ts'
import { useCopy } from '../../hooks/use-copy.ts'
import { useMoodAnnouncement } from '../../hooks/use-mood-announcement.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { useNarrowScreen, useViewportHeight } from '../../hooks/use-narrow-screen.ts'
import { useReactionBubbles } from '../../hooks/use-reaction-bubbles.ts'
import { useSound } from '../../hooks/use-sound.ts'
import { useTabVisible } from '../../hooks/use-tab-visible.ts'
import { useTable3d } from '../../hooks/use-table3d.ts'
import { isAmbientActive } from '../../lib/ambient-life.ts'
import { describeVerdict } from '../../lib/describe-verdict.ts'
import { isSoftwareRendering } from '../../lib/effects/render-capability.ts'
import { groupBadgeOf } from '../../lib/group-palette.ts'
import { isParticipantInTurn } from '../../lib/group-turn.ts'
import { tableHintOf } from '../../lib/mood-hint.ts'
import type { ExtremeCards } from '../../lib/round.ts'
import { seatExitMotion } from '../../lib/seat-exit.ts'
import {
  COMPACT_SEATS_FROM,
  MAX_SEATS_AROUND_TABLE_ON_DESKTOP,
  requiredTableLayoutWidth,
  type SeatSide,
  seatsBySide,
  tableFitsViewportHeight,
  WIDE_TABLE_MIN_WIDTH,
} from '../../lib/seat-layout.ts'
import { signalSummaryText, summarizeSignals } from '../../lib/signal-summary.ts'
import { SOUND_CUE } from '../../lib/sound/sound-cues.ts'
import { nobodyVotedInTurn, TABLE_MOOD, tableMoodOf, turnVoteCounts } from '../../lib/table-mood.ts'
import { seatCardPositions } from '../../lib/table3d/seat-card-layout.ts'
import {
  TABLE3D_CONTROL_BAR_GAP,
  TABLE3D_CONTROL_BAR_HEIGHT,
} from '../../lib/table3d/table-layout.ts'
import { planTable3d } from '../../lib/table3d/table-plan.ts'
import { canLandAt, isAiming } from '../../lib/throws/aiming.ts'
import { useAimingStore } from '../../stores/aiming-store.ts'
import { EFFECT_KIND, useEffectsStore } from '../../stores/effects-store.ts'
import { useTable3dStore } from '../../stores/table3d-store.ts'
import { Button } from '../ui/button.tsx'
import { ShortcutKey } from '../ui/shortcut-key.tsx'
import { AimTargetOverlay } from './aim-target-overlay.tsx'
import { FeltDust } from './felt-dust.tsx'
import { GroupsEditor } from './groups-editor.tsx'
import { PokerThrowLayer } from './poker-throw-layer.tsx'
import { type ExtremeKind, SEAT_PRESENTATION, Seat, type SeatPresentation } from './seat.tsx'
import { Table3dErrorBoundary } from './table3d/table3d-error-boundary.tsx'
import { TimerDisplay, TimerPicker } from './timer-controls.tsx'

const Table3dCanvas = lazy(() => import('./table3d/table3d-canvas.tsx'))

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
  onMoveParticipantToGroup: (participantId: string, groupId: string | null) => void
  onSetGroups: (groups: { id: string | null; name: string }[]) => void
}

// The direct child of AnimatePresence: a seat that leaves the list fades out instead of vanishing.
function SeatSlot({
  id,
  children,
  className = '',
  style,
}: {
  id: string
  children: ReactNode
  className?: string
  style?: CSSProperties
}) {
  const { calm } = useMotionLevel()
  // AnimatePresence hands its `custom` (who is still at the table) to the exit of a seat that is leaving its list.
  const variants = {
    gone: (seatedIds: ReadonlySet<string>) => {
      const { duration, ...target } = seatExitMotion({ stillSeated: seatedIds.has(id), calm })
      return { ...target, transition: { duration } }
    },
  }
  return (
    <motion.li className={`list-none ${className}`} style={style} variants={variants} exit="gone">
      {children}
    </motion.li>
  )
}

// Hidden on phones, where the felt has no spare room; the hint line carries the meaning.
function GhostSeats() {
  return (
    <>
      {[0, 1].map((slot) => (
        <span
          key={slot}
          aria-hidden="true"
          style={{ animationDelay: `-${slot * 2}s` }}
          className={`ambient-breathe pointer-events-none absolute top-1/2 -mt-4 hidden size-8 rounded-full border-2 border-dashed border-current text-on-table-muted opacity-40 min-[480px]:block ${
            slot === 0 ? 'left-6' : 'right-6'
          }`}
        />
      ))}
    </>
  )
}

function extremeKindOf(vote: string | undefined, extremes: ExtremeCards | null): ExtremeKind {
  if (!vote || !extremes) return null
  if (vote === extremes.lowest) return 'lowest'
  if (vote === extremes.highest) return 'highest'
  return null
}

function CountdownOverlay({ countdown }: { countdown: number }) {
  const { calm } = useMotionLevel()
  return (
    <div className="absolute inset-0 grid place-items-center">
      <AnimatePresence mode="wait">
        <motion.div
          key={countdown}
          className="font-serif text-7xl leading-none text-primary"
          initial={{ opacity: 0, scale: calm ? 1 : 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: calm ? 1 : 1.15 }}
          transition={{ duration: 0.15 }}
          role="status"
        >
          {countdown}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

type TableCenterProps = Omit<
  RoomTableProps,
  | 'extremes'
  | 'onTransferFacilitator'
  | 'onRemoveParticipant'
  | 'onRegenerateAvatar'
  | 'onMoveParticipantToGroup'
> & { moodHint: string | null }

function TableTitle({
  view,
  revealed,
  consensus,
}: Pick<TableCenterProps, 'view' | 'revealed' | 'consensus'>) {
  const copy = useCopy()
  const isFacilitator = view.viewerId === view.facilitatorId
  const everyoneVoted = tableMoodOf(view) === TABLE_MOOD.allVoted
  const title = revealed
    ? consensus
      ? copy.room.consensus
      : copy.room.divergence
    : isFacilitator && everyoneVoted
      ? copy.room.tableTitleAllVoted
      : view.viewerVote !== null
        ? copy.room.tableTitleVoted
        : copy.room.tableTitleVoting

  return (
    <h2
      className={`font-serif text-2xl leading-tight ${revealed && consensus ? 'text-on-table-primary' : ''}`}
    >
      {title}
    </h2>
  )
}

function TableStatusLine({
  view,
  revealed,
  singleRow = false,
}: Pick<TableCenterProps, 'view' | 'revealed'> & { singleRow?: boolean }) {
  const copy = useCopy()
  const { voted: votedCount, connected: connectedCount } = turnVoteCounts(view)
  return (
    <p
      className={`mt-1 flex items-center justify-center gap-x-2 text-xs text-on-table-muted ${
        singleRow ? 'whitespace-nowrap' : 'flex-wrap'
      }`}
    >
      <span>
        {copy.header.round} {String(view.round).padStart(2, '0')}
      </span>
      <span aria-hidden="true">·</span>
      <span className="font-medium text-on-table-primary" aria-live="polite">
        {revealed ? copy.room.phase.revealed : copy.room.phase.voting}
      </span>
      <span aria-hidden="true">·</span>
      <span className="inline-flex items-center gap-1">
        <Users className="size-3.5" aria-hidden="true" />
        {copy.room.votedCount(votedCount, connectedCount)}
      </span>
    </p>
  )
}

function TableSignalLine({ view }: Pick<TableCenterProps, 'view'>) {
  const copy = useCopy()
  const signalSummary = signalSummaryText(summarizeSignals(view.participants), copy)
  return (
    <p
      aria-live="polite"
      title={signalSummary ?? undefined}
      className="mt-1 h-4 max-w-[20rem] truncate text-xs text-on-table-primary"
    >
      {signalSummary}
    </p>
  )
}

function TableInfoSlot({
  view,
  revealed,
  moodHint,
}: Pick<TableCenterProps, 'view' | 'revealed' | 'moodHint'>) {
  const copy = useCopy()
  const isFacilitator = view.viewerId === view.facilitatorId
  const facilitatorName =
    view.participants.find((participant) => participant.id === view.facilitatorId)?.name ?? ''
  return (
    <div className="mt-1 flex h-10 items-center">
      {revealed && hasPhase(view, PHASE.revealed) ? (
        <p className="max-w-[20rem] text-xs text-balance text-on-table-muted">
          {describeVerdict(view, copy).detail}
        </p>
      ) : view.timer ? (
        <TimerDisplay timer={view.timer} />
      ) : moodHint ? (
        <p
          title={moodHint}
          className="line-clamp-2 max-w-[20rem] text-center text-xs text-balance text-on-table-muted"
        >
          {moodHint}
        </p>
      ) : (
        !isFacilitator &&
        hasPhase(view, PHASE.voting) && (
          <p className="text-xs text-on-table-muted">
            {copy.room.waitingForFacilitator(facilitatorName)}
          </p>
        )
      )}
    </div>
  )
}

function FacilitatorActions({
  view,
  onReveal,
  onReset,
  onStartTimer,
  onStopTimer,
  onSetLocked,
  onSetGroups,
  timerOpensUpward = false,
}: Pick<
  TableCenterProps,
  'view' | 'onReveal' | 'onReset' | 'onStartTimer' | 'onStopTimer' | 'onSetLocked' | 'onSetGroups'
> & { timerOpensUpward?: boolean }) {
  const copy = useCopy()
  const isFacilitator = view.viewerId === view.facilitatorId
  const nobodyVoted = nobodyVotedInTurn(view)
  const hasGroups = view.groups.length > 0
  return (
    <>
      {isFacilitator &&
        (!hasPhase(view, PHASE.voting) ? (
          hasGroups ? (
            // "Vote again" in the controls row restarts the round; this slot keeps its height so nothing moves.
            <div aria-hidden="true" className="h-11" />
          ) : (
            <Button
              variant="primary"
              onClick={onReset}
              title={copy.room.newRoundShortcut}
              aria-keyshortcuts="N"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              {copy.room.newRound}
              <ShortcutKey>N</ShortcutKey>
            </Button>
          )
        ) : (
          <Button
            variant="primary"
            onClick={onReveal}
            disabled={nobodyVoted}
            title={nobodyVoted ? copy.room.waitingForVotes : copy.room.revealShortcut}
            aria-keyshortcuts="R"
          >
            <Eye className="size-4" aria-hidden="true" />
            {copy.room.reveal}
            <ShortcutKey>R</ShortcutKey>
          </Button>
        ))}
      <div className="flex flex-wrap items-center justify-center gap-1">
        {isFacilitator && (
          // Kept in place after the reveal (hidden) so the lock button does not slide sideways.
          <div className={hasPhase(view, PHASE.voting) ? '' : 'invisible'}>
            <TimerPicker
              running={view.timer !== null}
              onStart={onStartTimer}
              onStop={onStopTimer}
              opensUpward={timerOpensUpward}
            />
          </div>
        )}
        {isFacilitator && view.groups.length === 0 && (
          <GroupsEditor view={view} onSave={onSetGroups} />
        )}
        {isFacilitator ? (
          <button
            type="button"
            onClick={() => onSetLocked(!view.locked)}
            aria-pressed={view.locked}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-3 text-[0.8125rem] font-medium text-foreground hover:bg-accent"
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
            <p className="flex items-center gap-2 text-xs text-on-table-muted">
              <Lock className="size-3.5" aria-hidden="true" />
              {copy.lock.lockedNote}
            </p>
          )
        )}
      </div>
    </>
  )
}

/**
 * The middle of the table. It keeps the same slots in every state (title, status line, timer, actions),
 * and the 3-2-1 countdown sits over it, so nothing around the table moves when the round changes.
 */
function TableCenter(props: TableCenterProps & { horizontal: boolean }) {
  const { view, countdown, horizontal } = props
  const isFacilitator = view.viewerId === view.facilitatorId
  const counting = countdown !== null

  return (
    <div className="relative z-20">
      <div
        className={`flex items-center ${horizontal ? 'gap-10' : 'flex-col gap-2'} ${counting ? 'invisible' : ''}`}
        aria-hidden={counting}
      >
        <div className={`flex flex-col items-center text-center ${horizontal ? 'w-[20rem]' : ''}`}>
          <TableTitle {...props} />
          <TableStatusLine {...props} />
          <TableSignalLine {...props} />
          <TableInfoSlot {...props} />
        </div>
        <div
          className={`flex flex-col items-center justify-center gap-2 ${
            isFacilitator ? (horizontal ? 'min-h-24 min-w-[15rem]' : 'min-h-24') : ''
          }`}
        >
          <FacilitatorActions {...props} />
        </div>
      </div>
      {counting && <CountdownOverlay countdown={countdown} />}
    </div>
  )
}

/** In 3D only the title and the status line sit on the felt, which is too small for the rest. */
function Table3dFeltCenter(
  props: Pick<TableCenterProps, 'view' | 'revealed' | 'consensus' | 'countdown'>,
) {
  const counting = props.countdown !== null
  return (
    <div className="relative w-[16rem]">
      <div
        className={`flex flex-col items-center text-center whitespace-nowrap ${counting ? 'invisible' : ''}`}
        aria-hidden={counting}
      >
        <TableTitle {...props} />
        <TableStatusLine {...props} singleRow />
      </div>
      {props.countdown !== null && <CountdownOverlay countdown={props.countdown} />}
    </div>
  )
}

// The rest of the table centre, under the 3D table. Its height is reserved for guests too, so a
// change of facilitator moves nothing.
function Table3dControlBar(props: TableCenterProps) {
  const counting = props.countdown !== null
  return (
    <div
      className={`flex items-center justify-center gap-10 ${counting ? 'invisible' : ''}`}
      aria-hidden={counting}
      style={{
        height: `${TABLE3D_CONTROL_BAR_HEIGHT / 16}rem`,
        marginTop: `${TABLE3D_CONTROL_BAR_GAP / 16}rem`,
      }}
    >
      <div className="flex w-[20rem] flex-col items-center text-center">
        <TableSignalLine {...props} />
        <TableInfoSlot {...props} />
      </div>
      {/* The actions keep one row (the bar's height is fixed); the text column gives up width instead. */}
      <div className="flex min-w-[15rem] shrink-0 flex-col items-center justify-center gap-2">
        <FacilitatorActions {...props} timerOpensUpward />
      </div>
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
  onMoveParticipantToGroup,
  onSetGroups,
}: RoomTableProps) {
  const narrow = useNarrowScreen()
  const viewportHeight = useViewportHeight()
  const [measureRef, layoutWidth] = useMeasuredWidth()
  const votes = hasPhase(view, PHASE.revealed) ? view.votes : {}
  const viewerFirst = [
    ...view.participants.filter((participant) => participant.id === view.viewerId),
    ...view.participants.filter((participant) => participant.id !== view.viewerId),
  ]
  const compact = viewerFirst.length >= COMPACT_SEATS_FROM
  const extremesVisible = revealed && !consensus ? extremes : null
  const copy = useCopy()
  const arrivals = useArrivals(view.participants, view.viewerId)
  const { play } = useSound()
  useEffect(() => {
    if (arrivals.size > 0) play(SOUND_CUE.arrival)
  }, [arrivals, play])
  const seatedIds = useMemo(
    () => new Set(view.participants.map((participant) => participant.id)),
    [view.participants],
  )
  const { calm } = useMotionLevel()
  const tabVisible = useTabVisible()
  const ambient = isAmbientActive({
    calm,
    seatCount: viewerFirst.length,
    tabVisible,
  })
  const mood = tableMoodOf(view)
  const moodHint = tableHintOf(view, mood, copy)
  const moodAnnouncement = useMoodAnnouncement(mood, moodHint, view.activeGroupId)
  const showGhostSeats = ambient && mood === TABLE_MOOD.alone
  const trippedEffects = useEffectsStore((state) => state.trippedEffects)
  const [softwareRendering] = useState(isSoftwareRendering)
  const withGroups = view.groups.length > 0
  const fittedBefore = useRef(false)
  const table3dPlan = useMemo(
    () =>
      layoutWidth === null
        ? null
        : planTable3d({
            seatCount: viewerFirst.length,
            columnWidth: layoutWidth,
            viewportHeight,
            withGroups,
            wasFitting: fittedBefore.current,
          }),
    [layoutWidth, viewportHeight, viewerFirst.length, withGroups],
  )
  const table3dLayoutFits = table3dPlan?.fits ?? false
  useLayoutEffect(() => {
    fittedBefore.current = table3dLayoutFits
  }, [table3dLayoutFits])
  const table3d = useTable3d(viewerFirst.length, table3dLayoutFits)
  const publishTable3dLayoutFits = useTable3dStore((state) => state.setLayoutFits)
  // Before paint, so the header toggle never shows a stale reason for a frame.
  useLayoutEffect(() => {
    publishTable3dLayoutFits(table3dLayoutFits)
  }, [table3dLayoutFits, publishTable3dLayoutFits])
  useLayoutEffect(() => () => publishTable3dLayoutFits(true), [publishTable3dLayoutFits])
  const dustOn = ambient && !trippedEffects[EFFECT_KIND.dust] && !softwareRendering
  const reactions = useReactionBubbles()
  const aiming = useAimingStore((state) => state.aiming)
  const throwAt = useAimThrow()
  const cancelAiming = useAimingStore((state) => state.dispatch)
  useEffect(() => {
    if (!view.throwsEnabled) cancelAiming({ type: 'cancel' })
  }, [view.throwsEnabled, cancelAiming])
  // The store outlives the room: leaving while aiming must not leave targets over the next table.
  useEffect(() => () => cancelAiming({ type: 'cancel' }), [cancelAiming])
  const tableAim = isAiming(aiming)
    ? { label: copy.throws.atTable, onAim: () => void throwAt({ type: THROW_AIM.table }) }
    : null
  const seatAimOf = (participant: (typeof viewerFirst)[number]) => {
    if (!isAiming(aiming) || participant.id === view.viewerId) return undefined
    const target = { type: THROW_AIM.seat, participantId: participant.id } as const
    const allowed = canLandAt(aiming, target)
    return {
      label: allowed
        ? copy.throws.atSeat(participant.name)
        : copy.throws.noTomatoAtSeat(participant.name),
      disabled: !allowed,
      onAim: () => void throwAt(target),
    }
  }
  const reactorName = view.participants.find(
    ({ id }) => id === reactions.latest?.participantId,
  )?.name
  const renderSeat = (
    participant: (typeof viewerFirst)[number],
    index: number,
    side: SeatSide = 'bottom',
    presentation: SeatPresentation = SEAT_PRESENTATION.full,
  ) => (
    <Seat
      participant={participant}
      index={index}
      side={side}
      presentation={presentation}
      compact={compact}
      justArrived={arrivals.has(participant.id)}
      ambient={ambient}
      waiting={
        ambient &&
        mood === TABLE_MOOD.waiting &&
        participant.connected &&
        !participant.hasVoted &&
        isParticipantInTurn(view, participant)
      }
      groupBadge={groupBadgeOf(view.groups, participant.groupId, copy.groups.noGroup)}
      inTurn={isParticipantInTurn(view, participant)}
      seatCount={viewerFirst.length}
      ownVote={participant.id === view.viewerId ? view.viewerVote : null}
      bubbles={reactions.live.filter(({ participantId }) => participantId === participant.id)}
      onBubbleDone={reactions.release}
      aim={seatAimOf(participant)}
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
      moveToGroup={
        view.viewerId === view.facilitatorId &&
        participant.id !== view.viewerId &&
        view.groups.length > 0
          ? {
              groups: view.groups,
              groupId: participant.groupId,
              onMove: (groupId) => onMoveParticipantToGroup(participant.id, groupId),
            }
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
  // Alone, the top row is already reserved (holding a ghost seat): the table must not drop when the second person sits there.
  const reservesTopRow = viewerFirst.length === 1
  const sidesForFit = reservesTopRow ? seatsBySide(2) : sides
  const fitsAroundTable =
    !narrow &&
    tableFitsViewportHeight(sidesForFit, viewportHeight, view.groups.length > 0) &&
    viewerFirst.length <= MAX_SEATS_AROUND_TABLE_ON_DESKTOP &&
    (layoutWidth === null || requiredTableLayoutWidth(sides, compact) <= layoutWidth)
  const wideTable =
    fitsAroundTable &&
    (layoutWidth === null ||
      requiredTableLayoutWidth(sides, compact, WIDE_TABLE_MIN_WIDTH) <= layoutWidth)

  const reactionStatus = (
    <>
      <PokerThrowLayer viewerId={view.viewerId} />
      <p key={reactions.latest?.id} role="status" aria-live="polite" className="sr-only">
        {reactions.latest && reactorName
          ? copy.reactions.reacted(reactorName, copy.reactions.names[reactions.latest.kind])
          : ''}
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {moodAnnouncement}
      </p>
    </>
  )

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
      onSetGroups={onSetGroups}
      horizontal={wideTable}
      moodHint={moodHint}
    />
  )

  if (table3d.active && table3dPlan) {
    const { cardWidth } = table3dPlan
    const table3dScene = table3dPlan.layout
    const { box, camera, seats, felt, outline } = table3dScene
    const boxAspect = { aspectRatio: `${box.width} / ${box.height}` }
    const percentOfBox = (point: { x: number; y: number }) => ({
      left: `${(point.x / box.width) * 100}%`,
      top: `${(point.y / box.height) * 100}%`,
    })
    const centerProps = {
      view,
      revealed,
      countdown,
      consensus,
      onReveal,
      onReset,
      onStartTimer,
      onStopTimer,
      onSetLocked,
      onSetGroups,
      moodHint,
    }
    const cardPositions = seatCardPositions(table3dScene, cardWidth)
    const seatCards = viewerFirst.map((participant, index) => ({
      id: participant.id,
      position: cardPositions[index] ?? { x: 0, z: 0 },
      present: participant.hasVoted && isParticipantInTurn(view, participant),
      vote: votes[participant.id],
      revealed,
      index,
      extreme: extremeKindOf(votes[participant.id], extremesVisible) !== null,
      isViewer: participant.id === view.viewerId,
      ownVote: participant.id === view.viewerId ? view.viewerVote : null,
    }))

    // Same order as the 2D table: the facilitator reaches "Reveal" (in the bar) before the seats.
    return (
      // The box was sized into the room's bottom padding (table3dBoxSize).
      <div ref={measureRef} className={`w-full ${withGroups || revealed ? '' : '-mb-8'}`}>
        {reactionStatus}
        <div className="relative">
          <div className="relative w-full" style={boxAspect}>
            <Table3dErrorBoundary>
              <Suspense fallback={null}>
                <Table3dCanvas
                  camera={camera}
                  cards={seatCards}
                  cardWidth={cardWidth}
                  calm={calm}
                  deckValues={view.cards}
                />
              </Suspense>
            </Table3dErrorBoundary>
            <div
              data-throw-table
              data-mood={mood}
              className="absolute rounded-full"
              style={{
                ...percentOfBox({ x: felt.left, y: felt.top }),
                width: `${(felt.width / box.width) * 100}%`,
                height: `${(felt.height / box.height) * 100}%`,
              }}
            >
              {tableAim && <AimTargetOverlay {...tableAim} />}
            </div>
            {consensus && revealed && (
              <svg
                aria-hidden="true"
                data-consensus-outline
                className="pointer-events-none absolute inset-0 size-full overflow-visible fill-none stroke-primary"
                viewBox={`0 0 ${box.width} ${box.height}`}
              >
                <polygon
                  points={outline.map(({ x, y }) => `${x},${y}`).join(' ')}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            )}
            <div
              className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
              style={percentOfBox(table3dScene.center)}
            >
              <Table3dFeltCenter {...centerProps} />
            </div>
          </div>
          <Table3dControlBar {...centerProps} />
          <ul
            className={`pointer-events-none absolute inset-x-0 top-0 m-0 list-none p-0 ${
              isAiming(aiming) ? 'z-40' : 'z-10'
            }`}
            style={boxAspect}
          >
            <AnimatePresence custom={seatedIds}>
              {viewerFirst.map((participant, index) => {
                const seat = seats[index]
                if (!seat) return null
                return (
                  <SeatSlot
                    key={participant.id}
                    id={participant.id}
                    className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
                    style={percentOfBox(seat)}
                  >
                    {renderSeat(participant, index, 'bottom', SEAT_PRESENTATION.compact)}
                  </SeatSlot>
                )
              })}
            </AnimatePresence>
          </ul>
        </div>
      </div>
    )
  }

  if (!fitsAroundTable) {
    return (
      <div ref={measureRef} className="w-full">
        {reactionStatus}
        <div
          data-throw-table
          data-ambient={ambient}
          data-mood={mood}
          className={`table-surface relative rounded-[2rem] px-3 ${narrow ? 'py-5' : 'py-4'} ${ringClasses}`}
        >
          {tableAim && <AimTargetOverlay {...tableAim} />}
          <FeltDust mood={mood} active={dustOn} />
          {showGhostSeats && <GhostSeats />}
          <div className="relative z-20 flex justify-center pb-4">{center}</div>
          <ul
            className={`relative m-0 flex flex-wrap justify-center gap-y-3 p-0 ${
              // Above the table's own target, or a tap on a seat would land on the table.
              isAiming(aiming) ? 'pointer-events-none z-40' : 'z-10'
            }`}
          >
            <AnimatePresence custom={seatedIds}>
              {/* The viewer goes last, so the closing row is centred under everybody else. */}
              {[
                ...viewerFirst
                  .slice(1)
                  .map((participant, offset) => [participant, offset + 1] as const),
                [viewerFirst[0], 0] as const,
              ].map(
                ([participant, index]) =>
                  participant && (
                    <SeatSlot key={participant.id} id={participant.id} className="px-3">
                      {renderSeat(participant, index, 'bottom')}
                    </SeatSlot>
                  ),
              )}
            </AnimatePresence>
          </ul>
        </div>
      </div>
    )
  }

  const renderSide = (side: SeatSide, className: string) => (
    <ul className={`m-0 flex list-none gap-x-3 gap-y-2 p-0 ${className}`}>
      <AnimatePresence custom={seatedIds}>
        {sides[side].map((index) => {
          const participant = viewerFirst[index]
          if (!participant) return null
          return (
            <SeatSlot key={participant.id} id={participant.id}>
              {renderSeat(participant, index, side)}
            </SeatSlot>
          )
        })}
      </AnimatePresence>
    </ul>
  )

  // The center comes first in the document so the facilitator reaches "Reveal" before the seats;
  // the grid areas keep it in the middle on screen.
  return (
    <div ref={measureRef} className="w-full">
      {reactionStatus}
      <div className="mx-auto grid w-fit max-w-full grid-cols-[auto_minmax(14rem,max-content)_auto] items-center justify-center gap-x-4 gap-y-3">
        <div
          data-throw-table
          data-ambient={ambient}
          data-mood={mood}
          className={`table-surface relative col-start-2 row-start-2 flex items-center justify-center self-stretch px-10 ${wideTable ? 'min-h-[13rem] min-w-[44rem] py-6' : 'min-h-[12rem] min-w-[26rem] py-5'} ${ringClasses} ${
            sides.left.length > 1 ? 'rounded-[4rem]' : 'rounded-[125px]'
          }`}
        >
          {tableAim && <AimTargetOverlay {...tableAim} />}
          <FeltDust mood={mood} active={dustOn} />
          {center}
        </div>
        {reservesTopRow ? (
          <div
            aria-hidden="true"
            className={`col-start-2 row-start-1 grid place-items-center ${view.groups.length > 0 ? 'h-[6.25rem]' : 'h-[5.125rem]'}`}
          >
            {showGhostSeats && (
              <span className="ambient-breathe size-8 rounded-full border-2 border-dashed border-current text-muted-foreground opacity-40" />
            )}
          </div>
        ) : (
          renderSide('top', 'col-start-2 row-start-1 items-end justify-evenly')
        )}
        {renderSide('left', 'col-start-1 row-start-2 flex-col items-end justify-center')}
        {renderSide('right', 'col-start-3 row-start-2 flex-col items-start justify-center')}
        {renderSide('bottom', 'col-start-2 row-start-3 items-start justify-evenly')}
      </div>
    </div>
  )
}
