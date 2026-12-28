import { hasPhase, PHASE, type PokerRoomView, THROW_AIM } from '@sprintkit/shared'
import { AnimatePresence, motion } from 'motion/react'
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useAimThrow } from '../../hooks/use-aim-throw.ts'
import { useCopy } from '../../hooks/use-copy.ts'
import { useEndAimingWithTable } from '../../hooks/use-end-aiming-with-table.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { useNarrowScreen, useViewportHeight } from '../../hooks/use-narrow-screen.ts'
import { useTabVisible } from '../../hooks/use-tab-visible.ts'
import { useTableAnnouncements } from '../../hooks/use-table-announcements.ts'
import { isAmbientActive } from '../../lib/ambient-life.ts'
import { isSoftwareRendering } from '../../lib/effects/render-capability.ts'
import { groupBadgeOf } from '../../lib/group-palette.ts'
import { isParticipantInTurn } from '../../lib/group-turn.ts'
import { turnHintOf } from '../../lib/mood-hint.ts'
import { type ExtremeCards, extremeKindOf } from '../../lib/round.ts'
import { seatActionsOf, seatAimOf } from '../../lib/seat-actions.ts'
import { seatExitMotion } from '../../lib/seat-exit.ts'
import {
  COMPACT_SEATS_FROM,
  fitPhoneTable,
  fitTableToScreen,
  MAX_SEATS_AROUND_TABLE_ON_DESKTOP,
  MAX_SEATS_AROUND_TABLE_ON_PHONE,
  MIN_TABLE_SCALE,
  PHONE_TABLE_LAYOUT_MIN_WIDTH,
  phoneSeatsBySide,
  ROOMY_TABLE_MAX_SEATS,
  requiredTableLayoutWidth,
  type SeatSide,
  seatsBySide,
  tableAreaHeight,
} from '../../lib/seat-layout.ts'
import { TABLE_MOOD } from '../../lib/table-mood.ts'
import { isAiming } from '../../lib/throws/aiming.ts'
import { useAimingStore } from '../../stores/aiming-store.ts'
import { EFFECT_KIND, useEffectsStore } from '../../stores/effects-store.ts'
import { AimTargetOverlay } from './aim-target-overlay.tsx'
import { FeltDust } from './felt-dust.tsx'
import { PokerThrowLayer } from './poker-throw-layer.tsx'
import { Seat } from './seat.tsx'
import { TableAnnouncements } from './table-announcements.tsx'
import { TableCenter } from './table-center.tsx'

const ROOMY_GRID_MIN_WIDTH = 1000
const ROOMY_GRID_MIN_HEIGHT = 800

// Width in CSS pixels normalized to a 16px root, so it compares with the rem-based seat sizes,
// and how far down the page the table starts.
function useMeasuredBox(): [(element: HTMLElement | null) => void, number | null, number] {
  const [width, setWidth] = useState<number | null>(null)
  const [top, setTop] = useState(0)
  const observerRef = useRef<ResizeObserver | null>(null)
  const elementRef = useRef<HTMLElement | null>(null)
  // A row above that grows while the page still fits the screen resizes neither the table nor the body.
  useLayoutEffect(() => {
    const element = elementRef.current
    if (element) setTop(Math.round(element.getBoundingClientRect().top + window.scrollY))
  })
  const measureRef = useCallback((element: HTMLElement | null) => {
    elementRef.current = element
    observerRef.current?.disconnect()
    observerRef.current = null
    if (!element) return
    const update = (pixels: number) => {
      const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
      setWidth(Math.round((pixels * 16) / (rootFontSize || 16)))
      setTop(Math.round(element.getBoundingClientRect().top + window.scrollY))
    }
    // Measured on attach (before paint) so the first frame already uses the right layout.
    update(element.getBoundingClientRect().width)
    const observer = new ResizeObserver(() => update(element.getBoundingClientRect().width))
    observer.observe(element)
    // Rows above the table (group controls, the toolbar wrapping) move it without resizing it.
    observer.observe(document.body)
    observerRef.current = observer
  }, [])
  return [measureRef, width, top]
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
  cardStep?: ReactNode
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
  cardStep,
}: RoomTableProps) {
  const narrow = useNarrowScreen()
  const viewportHeight = useViewportHeight()
  const [measureRef, layoutWidth, tableTop] = useMeasuredBox()
  const votes = hasPhase(view, PHASE.revealed) ? view.votes : {}
  const viewerFirst = [
    ...view.participants.filter((participant) => participant.id === view.viewerId),
    ...view.participants.filter((participant) => participant.id !== view.viewerId),
  ]
  const compact = viewerFirst.length >= COMPACT_SEATS_FROM
  const extremesVisible = revealed && !consensus ? extremes : null
  const copy = useCopy()
  const { arrivals, reactions, mood, moodHint, moodAnnouncement } = useTableAnnouncements(view)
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
  const showGhostSeats = ambient && mood === TABLE_MOOD.alone
  const trippedEffects = useEffectsStore((state) => state.trippedEffects)
  const [softwareRendering] = useState(isSoftwareRendering)
  const dustOn = ambient && !trippedEffects[EFFECT_KIND.dust] && !softwareRendering
  const aiming = useAimingStore((state) => state.aiming)
  const throwAt = useAimThrow()
  useEndAimingWithTable(view.throwsEnabled)
  const tableAim = isAiming(aiming)
    ? { label: copy.throws.atTable, onAim: () => void throwAt({ type: THROW_AIM.table }) }
    : null
  const aimContext = { aiming, viewerId: view.viewerId, copy: copy.throws, onThrow: throwAt }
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
      dense={narrow && fitsAroundTable}
      roomy={roomy}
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
      aim={seatAimOf(aimContext, participant)}
      isViewer={participant.id === view.viewerId}
      isFacilitator={participant.id === view.facilitatorId}
      vote={votes[participant.id]}
      revealed={revealed}
      extreme={extremeKindOf(votes[participant.id], extremesVisible)}
      {...seatActionsOf(view, participant, {
        onRegenerateAvatar,
        onTransferFacilitator,
        onRemoveParticipant,
        onMoveParticipantToGroup,
      })}
    />
  )

  const ringClasses = consensus && revealed ? 'outline-2 outline-offset-4 outline-primary' : ''

  const splitSeats = narrow ? phoneSeatsBySide : seatsBySide
  const sides = splitSeats(viewerFirst.length)
  // Alone, the top row is already reserved (holding a ghost seat): the table must not drop when the second person sits there.
  const reservesTopRow = viewerFirst.length === 1
  const sidesForFit = reservesTopRow ? splitSeats(2) : sides
  // A short or small desktop shrinks the same table; only a crowd too big for the screen gathers on it.
  const fitsAroundTable = narrow
    ? viewerFirst.length <= MAX_SEATS_AROUND_TABLE_ON_PHONE &&
      (layoutWidth === null || PHONE_TABLE_LAYOUT_MIN_WIDTH <= layoutWidth)
    : viewerFirst.length <= MAX_SEATS_AROUND_TABLE_ON_DESKTOP &&
      (layoutWidth === null ||
        requiredTableLayoutWidth(sides, compact) * MIN_TABLE_SCALE <= layoutWidth)
  // Larger faces only where they do not push the results off the screen: not with four seats on each end,
  // and on the felt grid only on a screen big enough to still show it whole.
  const roomy =
    !narrow &&
    (fitsAroundTable
      ? viewerFirst.length <= ROOMY_TABLE_MAX_SEATS
      : layoutWidth !== null &&
        layoutWidth >= ROOMY_GRID_MIN_WIDTH &&
        viewportHeight >= ROOMY_GRID_MIN_HEIGHT)
  const withGroups = view.groups.length > 0
  // The phone's table grows on a tablet held upright, where there is width to spare.
  const phoneScale = layoutWidth !== null && layoutWidth >= 560 ? 1.3 : 1
  const {
    scale: tableScale,
    topSpace,
    wide: wideTable,
  } = narrow || layoutWidth === null
    ? { scale: narrow ? phoneScale : 1, topSpace: 0, wide: false }
    : fitTableToScreen({
        sides: sidesForFit,
        layoutWidth,
        availableHeight: tableAreaHeight({
          viewportHeight,
          tableTop,
          withGroups,
          cardCount: view.cards.length,
          layoutWidth,
        }),
        compact,
        withGroups,
      })
  const phoneFit =
    narrow && fitsAroundTable
      ? fitPhoneTable((viewportHeight - tableTop) / phoneScale, view.groups.length > 0)
      : null

  const reactionStatus = (
    <>
      <PokerThrowLayer viewerId={view.viewerId} />
      <TableAnnouncements
        participants={view.participants}
        reactions={reactions}
        moodAnnouncement={moodAnnouncement}
      />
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
      cardStep={cardStep}
      dense={narrow && fitsAroundTable}
      // The vote count in the header already says how many are missing.
      moodHint={mood === TABLE_MOOD.waiting ? turnHintOf(view, copy) : moodHint}
    />
  )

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
                    <SeatSlot
                      key={participant.id}
                      id={participant.id}
                      // Only compact seats leave room for a gap beside them on the narrowest phones.
                      className={`${compact ? 'px-1' : 'px-0'} min-[380px]:px-3`}
                    >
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
    <ul className={`m-0 flex list-none gap-x-3 gap-y-4 p-0 ${className}`}>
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

  const desktopShape = `min-h-[11rem] ${wideTable ? 'min-w-[30rem]' : 'min-w-[26rem]'} px-8 py-3 ${
    sides.left.length > 1 ? 'rounded-[3.5rem]' : 'rounded-[100px]'
  }`
  const tableShape = narrow ? 'rounded-[3rem] px-1 py-3' : desktopShape
  // The phone's top row may be wider than the table, so it spans the side columns too.
  const topRowColumns = narrow ? 'col-span-3 col-start-1' : 'col-start-2'

  // Same height as one seat with a two-line name on the phone, so a long name up top does not move the table.
  const reservedRowHeights = narrow
    ? { plain: 'h-[6rem]', grouped: 'h-[7.125rem]' }
    : { plain: 'h-[5.875rem]', grouped: 'h-[7rem]' }
  const reservedRowHeight = reservedRowHeights[view.groups.length > 0 ? 'grouped' : 'plain']

  // The center comes first in the document so the facilitator reaches "Reveal" before the seats;
  // the grid areas keep it in the middle on screen.
  return (
    <div ref={measureRef} className="w-full">
      {reactionStatus}
      <div
        className={`mx-auto grid items-center justify-center gap-y-3 ${
          narrow
            ? 'w-full max-w-[26rem] grid-cols-[4.25rem_minmax(0,1fr)_4.25rem] gap-x-1'
            : 'w-fit max-w-full grid-cols-[auto_minmax(14rem,max-content)_auto] gap-x-6'
        }`}
        data-table-scale={tableScale}
        style={
          {
            '--table-scale': tableScale,
            zoom: tableScale,
            // The margin is zoomed too: the desktop space is in page pixels, the phone one already is not.
            marginTop: phoneFit?.topSpace ?? topSpace / tableScale,
          } as CSSProperties
        }
      >
        <div
          data-throw-table
          data-ambient={ambient}
          data-mood={mood}
          className={`table-surface relative col-start-2 row-start-2 flex items-center justify-center self-stretch ${tableShape} ${ringClasses}`}
          style={phoneFit ? { minHeight: phoneFit.tableHeight } : undefined}
        >
          {tableAim && <AimTargetOverlay {...tableAim} />}
          <FeltDust mood={mood} active={dustOn} />
          {center}
        </div>
        {reservesTopRow ? (
          <div
            aria-hidden="true"
            className={`${topRowColumns} row-start-1 grid place-items-center ${reservedRowHeight}`}
          >
            {showGhostSeats && (
              <span className="ambient-breathe size-8 rounded-full border-2 border-dashed border-current text-muted-foreground opacity-40" />
            )}
          </div>
        ) : (
          // With one seat or none the row keeps the reserved height, so the table does not move as people join.
          renderSide(
            'top',
            `${topRowColumns} row-start-1 items-end justify-evenly ${narrow || viewerFirst.length === 2 ? reservedRowHeight : ''}`,
          )
        )}
        {renderSide('left', 'col-start-1 row-start-2 flex-col items-end justify-center')}
        {renderSide('right', 'col-start-3 row-start-2 flex-col items-start justify-center')}
        {renderSide('bottom', 'col-start-2 row-start-3 items-start justify-evenly')}
      </div>
    </div>
  )
}
