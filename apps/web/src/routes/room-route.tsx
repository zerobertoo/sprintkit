import {
  easterEggOfRevealedRound,
  hasPhase,
  hasRoomKind,
  PHASE,
  type PokerRoomView,
  ROOM_KIND,
} from '@sprintkit/shared'
import { type FormEvent, lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { CardNoteStrip } from '../components/poker/card-note-strip.tsx'
import { CardStepButton, useCardStep } from '../components/poker/card-script/card-step-button.tsx'
import { CardSheet } from '../components/poker/card-sheet.tsx'
import { DeckStrip } from '../components/poker/deck-strip.tsx'
import { GroupControls } from '../components/poker/group-controls.tsx'
import { GroupPrompt } from '../components/poker/group-prompt.tsx'
import { PageFooter, PageHeader } from '../components/poker/page-chrome.tsx'
import { PresenceLine } from '../components/poker/presence-line.tsx'
import { ResultsPanel } from '../components/poker/results-panel.tsx'
import { RoomTable } from '../components/poker/room-table.tsx'
import { RoundEasterEggOverlay } from '../components/poker/round-easter-egg-overlay.tsx'
import { StatusScreen } from '../components/poker/status-screen.tsx'
import { RoomSettingsActions, TableStatusLine } from '../components/poker/table-center.tsx'
import { PovHud } from '../components/poker/table-pov/hud/hud-layout.tsx'
import { PovLoading } from '../components/poker/table-pov/pov-loading.tsx'
import { Table3dErrorBoundary } from '../components/poker/table3d/table3d-error-boundary.tsx'
import { RetroRoomScreen } from '../components/retro/retro-room-screen.tsx'
import { Button } from '../components/ui/button.tsx'
import { NameField } from '../components/ui/name-field.tsx'
import { useCopy } from '../hooks/use-copy.ts'
import {
  facilitatorShortcutFor,
  useFacilitatorShortcuts,
} from '../hooks/use-facilitator-shortcuts.ts'
import { useMotionLevel } from '../hooks/use-motion-level.ts'
import { useSidePanel, useSideSheet, useWideSheet } from '../hooks/use-narrow-screen.ts'
import { usePovStageHeight } from '../hooks/use-pov-stage-height.ts'
import { usePresenceAnnouncement } from '../hooks/use-presence-announcement.ts'
import { useRevealSequence } from '../hooks/use-reveal-sequence.ts'
import { useRoomSounds } from '../hooks/use-room-sounds.ts'
import { useRoundConfetti } from '../hooks/use-round-confetti.ts'
import { useTable3d } from '../hooks/use-table3d.ts'
import { useTimerEndChime } from '../hooks/use-timer-end-chime.ts'
import { CARD_STEP, discardRisksOf } from '../lib/card-script.ts'
import { activeGroup, needsGroupPick, viewerTurnState } from '../lib/group-turn.ts'
import { turnHintOf } from '../lib/mood-hint.ts'
import { ARRIVAL_PRESENCE_KINDS } from '../lib/presence-changes.ts'
import { findExtremeCards } from '../lib/round.ts'
import { nobodyVotedInTurn } from '../lib/table-mood.ts'
import { measureDisplayFrameMs } from '../lib/table-pov/display-rate.ts'
import { loadPovStage } from '../lib/table-pov/load-pov-stage.ts'
import { useCardScriptStore } from '../stores/card-script-store.ts'
import { useGroupsEditorStore } from '../stores/groups-editor-store.ts'
import { type RoomStatus, useRoomStore } from '../stores/room-store.ts'
import { useTable3dStore } from '../stores/table3d-store.ts'

// The display is sampled while the chunk loads: with the scene drawing, a slow GPU would pass for a slow display.
const PovStage = lazy(async () => {
  const [stage] = await Promise.all([loadPovStage(), measureDisplayFrameMs()])
  return stage
})

type CopyState = 'idle' | 'copied' | 'failed'

type StatusCopy = ReturnType<typeof useCopy>['status']

interface BlockingStatusScreen {
  title: string
  note: string
  recovery: 'home' | 'retry' | null
}

const BLOCKING_STATUS_SCREENS: Partial<
  Record<RoomStatus, (copy: StatusCopy) => BlockingStatusScreen>
> = {
  'not-found': (copy) => ({ title: copy.notFoundTitle, note: copy.notFoundNote, recovery: 'home' }),
  full: (copy) => ({ title: copy.fullTitle, note: copy.fullNote, recovery: null }),
  locked: (copy) => ({ title: copy.lockedTitle, note: copy.lockedNote, recovery: null }),
  banned: (copy) => ({ title: copy.bannedTitle, note: copy.bannedNote, recovery: null }),
  removed: (copy) => ({ title: copy.removedTitle, note: copy.removedNote, recovery: null }),
  error: (copy) => ({ title: copy.errorTitle, note: copy.errorNote, recovery: 'retry' }),
}

function JoinForm() {
  const copy = useCopy()
  const joinWithName = useRoomStore((state) => state.joinWithName)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      setError(copy.join.invalidName)
      return
    }
    void joinWithName(name.trim())
  }

  return (
    <div className="flex min-h-svh flex-col">
      <PageHeader />
      <main className="page-width flex flex-1 items-center justify-center py-16">
        <form
          className="flex w-full max-w-[24rem] flex-col gap-5"
          onSubmit={handleSubmit}
          noValidate
        >
          <h1 className="font-serif text-4xl leading-tight">{copy.join.title}</h1>
          <NameField
            label={copy.join.nameLabel}
            value={name}
            onChange={setName}
            placeholder={copy.home.namePlaceholder}
            error={error}
            focusOnMount
          />
          <Button type="submit" variant="primary" size="action">
            {copy.join.submit}
          </Button>
        </form>
      </main>
      <PageFooter />
    </div>
  )
}

function JoinedRoom() {
  const copy = useCopy()
  const view = useRoomStore((state) => state.view)

  if (!view) {
    return (
      <div className="flex min-h-svh flex-col">
        <PageHeader />
        <main className="page-width flex flex-1 items-center justify-center py-16">
          <p role="status" className="text-muted-foreground">
            {copy.room.connecting}
          </p>
        </main>
      </div>
    )
  }

  return hasRoomKind(view, ROOM_KIND.retro) ? (
    <RetroRoomScreen view={view} />
  ) : (
    <PokerRoomScreen view={view} />
  )
}

// Mounted only once the first room:state arrived, so a reload on a revealed round shows the cards at once.
function PokerRoomScreen({ view }: { view: PokerRoomView }) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  const online = useRoomStore((state) => state.online)
  const vote = useRoomStore((state) => state.vote)
  const reveal = useRoomStore((state) => state.reveal)
  const reset = useRoomStore((state) => state.reset)
  const startTimer = useRoomStore((state) => state.startTimer)
  const stopTimer = useRoomStore((state) => state.stopTimer)
  const transferFacilitator = useRoomStore((state) => state.transferFacilitator)
  const removeParticipant = useRoomStore((state) => state.removeParticipant)
  const setLocked = useRoomStore((state) => state.setLocked)
  const regenerateAvatar = useRoomStore((state) => state.regenerateAvatar)
  const setDrink = useRoomStore((state) => state.setDrink)
  const sendReaction = useRoomStore((state) => state.sendReaction)
  const setSignal = useRoomStore((state) => state.setSignal)
  const setReactionsEnabled = useRoomStore((state) => state.setReactionsEnabled)
  const setThrowsEnabled = useRoomStore((state) => state.setThrowsEnabled)
  const setCardNote = useRoomStore((state) => state.setCardNote)
  const setGroups = useRoomStore((state) => state.setGroups)
  const setParticipantGroup = useRoomStore((state) => state.setParticipantGroup)
  const setGroupTurn = useRoomStore((state) => state.setGroupTurn)
  const setTotalEnabled = useRoomStore((state) => state.setTotalEnabled)
  const setGroupFinal = useRoomStore((state) => state.setGroupFinal)
  const startNextCard = useRoomStore((state) => state.startNextCard)
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const presence = usePresenceAnnouncement(view.participants, view.viewerId, ARRIVAL_PRESENCE_KINDS)

  const { countdown, revealed } = useRevealSequence(view)
  const revealedView = hasPhase(view, PHASE.revealed) ? view : null
  const consensus = revealedView?.results.consensus ?? false
  const easterEgg = revealedView ? easterEggOfRevealedRound(revealedView) : null
  useRoundConfetti(easterEgg, consensus, view.round, revealed, calm, view.participants.length)
  useRoomSounds(view, revealed, easterEgg)
  useTimerEndChime(view.timer)
  const { headerRef, stageHeight } = usePovStageHeight()
  const table3d = useTable3d(view.participants.length, stageHeight)
  const publishStageHeight = useTable3dStore((state) => state.setStageHeight)
  // Before paint, so the header toggle never shows a stale reason for a frame.
  useLayoutEffect(() => {
    publishStageHeight(stageHeight)
    return () => publishStageHeight(Number.POSITIVE_INFINITY)
  }, [stageHeight, publishStageHeight])
  const votedCards = revealedView ? Object.values(revealedView.votes) : []

  useEffect(() => {
    if (copyState === 'idle') return
    const timer = setTimeout(() => setCopyState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [copyState])

  async function copyRoomLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  const extremes = revealedView ? findExtremeCards(view.cards, revealedView.votes) : null
  const isFacilitator = view.viewerId === view.facilitatorId
  // The store outlives the room and the role: an editor left open must not survive either.
  useEffect(() => {
    if (!isFacilitator) return
    return () => useGroupsEditorStore.getState().setOpen(false)
  }, [isFacilitator])
  const panelBeside = useSidePanel()
  const sheetAtSide = useSideSheet()
  const sheetIsWide = useWideSheet() && !sheetAtSide
  const step = useCardStep(view)
  // A pick or a pending question belongs to the round it was made in, and to whoever facilitates.
  useEffect(() => {
    useCardScriptStore.getState().reset()
  }, [view.round, view.activeGroupId, view.phase, isFacilitator])
  const nobodyVoted = nobodyVotedInTurn(view)
  useFacilitatorShortcuts(
    isFacilitator && countdown === null,
    view.phase,
    !nobodyVoted,
    () => void reveal(),
    () => {
      const turn = activeGroup(view)
      const { guard } = useCardScriptStore.getState()
      if (turn) guard(discardRisksOf(view, turn.id), () => void reset())
      else void reset()
    },
  )

  const cardActions = {
    openTurn: setGroupTurn,
    reveal,
    setFinal: setGroupFinal,
    newCard: startNextCard,
  }
  const hasPanel = view.groups.length > 0 || view.history.length > 0
  const controlsWith = (split: boolean, inSheet = false) => (
    <GroupControls
      view={view}
      isFacilitator={isFacilitator}
      resetShortcutActive={
        countdown === null && facilitatorShortcutFor('n', view.phase, false) === 'reset'
      }
      showStepButton={panelBeside}
      split={split}
      inSheet={inSheet}
      onSetGroups={(groups) => void setGroups(groups)}
      onPickOwnGroup={(groupId) => void setParticipantGroup(groupId)}
      onAssignParticipant={(participantId, groupId) =>
        void setParticipantGroup(groupId, participantId)
      }
      onOpenTurn={setGroupTurn}
      onReveal={reveal}
      onSetFinal={setGroupFinal}
      onVoteAgain={() => void reset()}
      onNewCard={startNextCard}
      onSetTotalEnabled={(enabled) => void setTotalEnabled(enabled)}
    />
  )
  const panel = hasPanel ? (
    <div
      key="panel"
      className="min-w-0 rounded-2xl border border-border bg-surface p-3 min-[1024px]:col-start-1 min-[1024px]:row-span-2 min-[1024px]:row-start-1 min-[1024px]:self-start"
    >
      {controlsWith(false)}
    </div>
  ) : (
    // Without groups it renders nothing, but stays mounted to move the focus when the first one appears.
    <div key="panel" className="contents">
      {controlsWith(false)}
    </div>
  )
  const table = (
    <div
      key="table"
      className={`flex min-w-0 flex-col gap-4 min-[800px]:gap-3 ${hasPanel ? 'min-[1024px]:col-start-2' : ''}`}
    >
      <RoomTable
        view={view}
        revealed={revealed}
        countdown={countdown}
        consensus={consensus}
        extremes={extremes}
        onReveal={() => void reveal()}
        onReset={() => void reset()}
        onStartTimer={(seconds) => void startTimer(seconds)}
        onStopTimer={() => void stopTimer()}
        onTransferFacilitator={(participantId) => void transferFacilitator(participantId)}
        onRemoveParticipant={(participantId) => void removeParticipant(participantId)}
        onSetLocked={(locked) => void setLocked(locked)}
        onRegenerateAvatar={() => void regenerateAvatar()}
        onSetGroups={(groups) => void setGroups(groups)}
        onMoveParticipantToGroup={(participantId, groupId) =>
          void setParticipantGroup(groupId, participantId)
        }
        cardStep={panelBeside ? null : <CardStepButton view={view} actions={cardActions} />}
      />
    </div>
  )
  const results = (
    <div
      key="results"
      className={`min-w-0 empty:hidden ${hasPanel ? 'min-[1024px]:col-start-2' : ''}`}
    >
      <ResultsPanel view={revealedView} revealed={revealed} />
    </div>
  )

  const flatTable = (
    <main className="page-width flex flex-1 flex-col">
      <h1 className="sr-only">{copy.room.title}</h1>
      <div
        className={`flex flex-1 flex-col gap-4 pt-4 pb-6 min-[800px]:gap-3 min-[800px]:pt-5 min-[800px]:pb-3 ${
          hasPanel
            ? 'min-[1024px]:grid min-[1024px]:grid-cols-[20rem_minmax(0,1fr)] min-[1024px]:grid-rows-[auto_1fr]'
            : ''
        }`}
      >
        {(panelBeside || !hasPanel) && panel}
        {table}
        {results}
      </div>
      <DeckStrip
        deck={view.deck}
        cards={view.cards}
        phase={view.phase}
        turnState={viewerTurnState(view)}
        turnNotice={
          needsGroupPick(view) ? (
            <GroupPrompt view={view} onPick={(groupId) => void setParticipantGroup(groupId)} />
          ) : (
            turnHintOf(view, copy)
          )
        }
        selected={view.viewerVote}
        onVote={(card) => void vote(card)}
        reactionsEnabled={view.reactionsEnabled}
        throwsEnabled={view.throwsEnabled}
        signal={
          view.participants.find((participant) => participant.id === view.viewerId)?.signal ?? null
        }
        isFacilitator={isFacilitator}
        onReact={sendReaction}
        onSignal={(signal) => void setSignal(signal)}
        onToggleReactions={(enabled) => void setReactionsEnabled(enabled)}
        onToggleThrows={(enabled) => void setThrowsEnabled(enabled)}
      />
    </main>
  )

  const toolbar = !table3d.active && (
    <>
      <div className="shrink-0 [&>p]:mt-0 min-[800px]:max-[999px]:[&>p>span:not(:last-child)]:sr-only min-[1280px]:[&>p>span:nth-child(n+3):not(:last-child)]:sr-only">
        <TableStatusLine view={view} revealed={revealed} />
      </div>
      <div className="@container min-w-[8.5rem] flex-1">
        <CardNoteStrip
          note={view.cardNote}
          isFacilitator={isFacilitator}
          onSave={(note) => void setCardNote(note)}
        />
      </div>
      <div
        className={`basis-full max-[799px]:min-h-5 min-[800px]:basis-auto max-[479px]:[&>div>*]:flex max-[479px]:[&>div]:items-start max-[479px]:[&_button]:flex-col max-[479px]:[&_button]:justify-center max-[479px]:[&_button]:gap-0.5 max-[479px]:[&_button]:px-1.5 max-[479px]:[&_button]:text-xs ${countdown !== null ? 'invisible' : ''}`}
        aria-hidden={countdown !== null}
      >
        <RoomSettingsActions
          view={view}
          onStartTimer={(seconds) => void startTimer(seconds)}
          onStopTimer={() => void stopTimer()}
          onSetLocked={(locked) => void setLocked(locked)}
          onSetGroups={(groups) => void setGroups(groups)}
        />
      </div>
      {!panelBeside && hasPanel && (
        <CardSheet
          atSide={sheetAtSide}
          needsValue={isFacilitator && step.kind === CARD_STEP.confirm && step.value === null}
        >
          {controlsWith(sheetIsWide, true)}
        </CardSheet>
      )}
    </>
  )

  return (
    <div className="flex min-h-svh flex-col">
      <div ref={headerRef} className="relative">
        <PageHeader
          copyState={copyState}
          onCopyLink={() => void copyRoomLink()}
          compact
          markOnlyOnPhones
          toolbar={toolbar || undefined}
          table3dSeatCount={view.participants.length}
        />
        {!online && (
          <p
            role="status"
            className="absolute top-full left-1/2 z-40 mt-2 w-max max-w-[calc(100vw-3rem)] -translate-x-1/2 rounded-md border border-border-strong bg-surface px-4 py-2 text-[0.8125rem] shadow-small-card"
          >
            {copy.room.offline}
          </p>
        )}
        {online && <PresenceLine announcement={presence} />}
      </div>
      {table3d.active ? (
        <Table3dErrorBoundary>
          <Suspense
            fallback={
              <main className="relative" style={{ height: stageHeight }}>
                <h1 className="sr-only">{copy.room.title}</h1>
                <PovLoading />
              </main>
            }
          >
            <main>
              <h1 className="sr-only">{copy.room.title}</h1>
              <PovStage
                view={view}
                revealed={revealed}
                consensus={consensus}
                height={stageHeight}
                extremes={consensus ? null : extremes}
                actions={{
                  onVote: (card) => void vote(card),
                  onPickOwnGroup: (groupId) => void setParticipantGroup(groupId),
                  onRegenerateAvatar: () => void regenerateAvatar(),
                  onTransferFacilitator: (participantId) => void transferFacilitator(participantId),
                  onRemoveParticipant: (participantId) => void removeParticipant(participantId),
                  onMoveParticipantToGroup: (participantId, groupId) =>
                    void setParticipantGroup(groupId, participantId),
                }}
              >
                <PovHud
                  view={view}
                  revealed={revealed}
                  countdown={countdown}
                  consensus={consensus}
                  actions={{
                    onReveal: reveal,
                    onReset: () => void reset(),
                    onStartTimer: (seconds) => void startTimer(seconds),
                    onStopTimer: () => void stopTimer(),
                    onSetLocked: (locked) => void setLocked(locked),
                    onSetGroups: (groups) => void setGroups(groups),
                    onSetCardNote: (note) => void setCardNote(note),
                    onSetFinal: setGroupFinal,
                    onPickOwnGroup: (groupId) => void setParticipantGroup(groupId),
                    onAssignParticipant: (participantId, groupId) =>
                      void setParticipantGroup(groupId, participantId),
                    onOpenTurn: setGroupTurn,
                    onVoteAgain: () => void reset(),
                    onNewCard: startNextCard,
                    onSetTotalEnabled: (enabled) => void setTotalEnabled(enabled),
                    onRegenerateAvatar: () => void regenerateAvatar(),
                    onSetDrink: (drink) => void setDrink(drink),
                    onReact: sendReaction,
                    onSignal: (signal) => void setSignal(signal),
                    onToggleReactions: (enabled) => void setReactionsEnabled(enabled),
                    onToggleThrows: (enabled) => void setThrowsEnabled(enabled),
                  }}
                />
              </PovStage>
            </main>
          </Suspense>
        </Table3dErrorBoundary>
      ) : (
        flatTable
      )}
      <RoundEasterEggOverlay
        easterEgg={easterEgg}
        round={view.round}
        active={revealed}
        card={votedCards[0] ?? ''}
        voters={votedCards.length}
        seatCount={view.participants.length}
        reducedMotion={calm}
      />
    </div>
  )
}

export function RoomRoute() {
  const copy = useCopy()
  const { roomId = '' } = useParams()
  const status = useRoomStore((state) => state.status)
  const enterRoom = useRoomStore((state) => state.enterRoom)
  const leaveRoom = useRoomStore((state) => state.leaveRoom)

  useEffect(() => {
    void enterRoom(roomId)
    return () => leaveRoom()
  }, [roomId, enterRoom, leaveRoom])

  if (status === 'needs-name') return <JoinForm />

  const screen = BLOCKING_STATUS_SCREENS[status]
  if (!screen) return <JoinedRoom />

  const { title, note, recovery } = screen(copy.status)
  return (
    <StatusScreen
      title={title}
      note={note}
      showNotFoundIllustration={recovery === 'home'}
      action={
        recovery === 'home' ? (
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-md bg-primary px-6 font-semibold text-primary-foreground"
          >
            {copy.status.home}
          </Link>
        ) : recovery === 'retry' ? (
          <Button variant="primary" onClick={() => void enterRoom(roomId)}>
            {copy.status.retry}
          </Button>
        ) : undefined
      }
    />
  )
}
