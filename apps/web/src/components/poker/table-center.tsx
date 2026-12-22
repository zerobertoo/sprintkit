import { hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'
import { Eye, Lock, LockOpen, RotateCcw, Users } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { describeVerdict } from '../../lib/describe-verdict.ts'
import { signalSummaryText, summarizeSignals } from '../../lib/signal-summary.ts'
import { nobodyVotedInTurn, TABLE_MOOD, tableMoodOf, turnVoteCounts } from '../../lib/table-mood.ts'
import {
  TABLE3D_CONTROL_BAR_GAP,
  TABLE3D_CONTROL_BAR_HEIGHT,
} from '../../lib/table3d/table-layout.ts'
import { Button } from '../ui/button.tsx'
import { ShortcutKey } from '../ui/shortcut-key.tsx'
import { GroupsEditor } from './groups-editor.tsx'
import { TimerDisplay, TimerPicker } from './timer-controls.tsx'

export function CountdownOverlay({ countdown }: { countdown: number }) {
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

export interface TableCenterProps {
  view: PokerRoomView
  revealed: boolean
  countdown: number | null
  consensus: boolean
  moodHint: string | null
  onReveal: () => void
  onReset: () => void
  onStartTimer: (seconds: number) => void
  onStopTimer: () => void
  onSetLocked: (locked: boolean) => void
  onSetGroups: (groups: { id: string | null; name: string }[]) => void
}

export function TableTitle({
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

export function TableStatusLine({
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

export function TableSignalLine({ view }: Pick<TableCenterProps, 'view'>) {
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

export function TableInfoSlot({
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

export function FacilitatorActions({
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
export function TableCenter(props: TableCenterProps & { horizontal: boolean }) {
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
export function Table3dFeltCenter(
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
export function Table3dControlBar(props: TableCenterProps) {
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
