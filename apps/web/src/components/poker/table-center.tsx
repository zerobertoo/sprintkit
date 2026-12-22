import { hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'
import { Eye, Lock, LockOpen, RotateCcw, Users } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { describeVerdict } from '../../lib/describe-verdict.ts'
import { signalSummaryText, summarizeSignals } from '../../lib/signal-summary.ts'
import { nobodyVotedInTurn, TABLE_MOOD, tableMoodOf, turnVoteCounts } from '../../lib/table-mood.ts'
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
  dense = false,
}: Pick<TableCenterProps, 'view' | 'revealed' | 'consensus'> & { dense?: boolean }) {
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
      className={`font-serif leading-tight ${dense ? 'text-lg' : 'text-xl'} ${revealed && consensus ? 'text-on-table-primary' : ''}`}
    >
      {title}
    </h2>
  )
}

export function TableStatusLine({ view, revealed }: Pick<TableCenterProps, 'view' | 'revealed'>) {
  const copy = useCopy()
  const { voted: votedCount, connected: connectedCount } = turnVoteCounts(view)
  return (
    <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2 text-xs text-on-table-muted">
      <span className="max-[479px]:sr-only">
        {copy.header.round} {String(view.round).padStart(2, '0')}
      </span>
      <span aria-hidden="true" className="max-[479px]:hidden">
        ·
      </span>
      <span className="font-medium text-on-table-primary max-[479px]:sr-only" aria-live="polite">
        {revealed ? copy.room.phase.revealed : copy.room.phase.voting}
      </span>
      <span aria-hidden="true" className="max-[479px]:hidden">
        ·
      </span>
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
      className="h-4 max-w-[20rem] truncate text-xs text-on-table-primary"
    >
      {signalSummary}
    </p>
  )
}

export function TableInfoSlot({
  view,
  revealed,
  moodHint,
  dense = false,
}: Pick<TableCenterProps, 'view' | 'revealed' | 'moodHint'> & { dense?: boolean }) {
  const copy = useCopy()
  const isFacilitator = view.viewerId === view.facilitatorId
  const facilitatorName =
    view.participants.find((participant) => participant.id === view.facilitatorId)?.name ?? ''
  return (
    <div className={`flex items-center ${dense ? 'h-12' : 'h-8'}`}>
      {revealed && hasPhase(view, PHASE.revealed) ? (
        <p className="max-w-[20rem] text-xs text-balance text-on-table-muted">
          {describeVerdict(view, copy).detail}
        </p>
      ) : view.timer ? (
        <TimerDisplay timer={view.timer} dense={dense} />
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

type RoundActionProps = Pick<TableCenterProps, 'view' | 'onReveal' | 'onReset'>

type RoomSettingsActionsProps = Pick<
  TableCenterProps,
  'view' | 'onStartTimer' | 'onStopTimer' | 'onSetLocked' | 'onSetGroups'
> & { timerOpensUpward?: boolean }

export function FacilitatorActions(props: RoundActionProps & RoomSettingsActionsProps) {
  return (
    <>
      <RoundAction {...props} />
      <RoomSettingsActions {...props} />
    </>
  )
}

function RoundAction({ view, onReveal, onReset }: RoundActionProps) {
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
            <div aria-hidden="true" className="h-9 pointer-coarse:h-11" />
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
    </>
  )
}

export function RoomSettingsActions({
  view,
  onStartTimer,
  onStopTimer,
  onSetLocked,
  onSetGroups,
  timerOpensUpward = false,
}: RoomSettingsActionsProps) {
  const copy = useCopy()
  const isFacilitator = view.viewerId === view.facilitatorId
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {isFacilitator && (
        // Disabled rather than hidden after the reveal: the row neither moves nor shows a hole.
        <TimerPicker
          running={view.timer !== null}
          disabled={!hasPhase(view, PHASE.voting)}
          onStart={onStartTimer}
          onStop={onStopTimer}
          opensUpward={timerOpensUpward}
        />
      )}
      {isFacilitator && view.groups.length === 0 && (
        <GroupsEditor view={view} onSave={onSetGroups} />
      )}
      {isFacilitator ? (
        <button
          type="button"
          onClick={() => onSetLocked(!view.locked)}
          title={view.locked ? copy.lock.unlock : copy.lock.lock}
          className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-2 rounded-md px-2 text-sm font-medium text-foreground hover:bg-accent pointer-coarse:min-h-11 pointer-coarse:min-w-11"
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
          <p
            title={copy.lock.lockedNote}
            className="flex items-center gap-2 text-xs text-muted-foreground"
          >
            <Lock className="size-3.5" aria-hidden="true" />
            {copy.lock.lockedNote}
          </p>
        )
      )}
    </div>
  )
}

/**
 * The middle of the table: title, the round's main action and one line of context. The slots keep their
 * size in every state, and the 3-2-1 countdown sits over them, so nothing around the table moves.
 */
export function TableCenter(props: TableCenterProps & { dense?: boolean }) {
  const { view, countdown, dense = false } = props
  const isFacilitator = view.viewerId === view.facilitatorId
  const counting = countdown !== null

  return (
    <div className="relative z-20">
      <div
        className={`flex flex-col items-center gap-1.5 text-center ${counting ? 'invisible' : ''}`}
        aria-hidden={counting}
      >
        <TableTitle {...props} dense={dense} />
        {isFacilitator && (
          <div className="flex min-h-9 items-center justify-center pointer-coarse:min-h-11">
            <RoundAction {...props} />
          </div>
        )}
        <div className="flex flex-col items-center">
          <TableInfoSlot {...props} dense={dense} />
          <TableSignalLine {...props} />
        </div>
      </div>
      {counting && <CountdownOverlay countdown={countdown} />}
    </div>
  )
}
