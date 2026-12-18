import { easterEggOfRevealedRound, type PokerRoomView } from '@sprintkit/shared'
import { useReducedMotion } from 'motion/react'
import { type FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { DeckStrip } from '../components/poker/deck-strip.tsx'
import { PageFooter, PageHeader } from '../components/poker/page-chrome.tsx'
import { ResultsPanel } from '../components/poker/results-panel.tsx'
import { RoomTable } from '../components/poker/room-table.tsx'
import { RoundEasterEggOverlay } from '../components/poker/round-easter-egg-overlay.tsx'
import { StatusScreen } from '../components/poker/status-screen.tsx'
import { RetroRoomScreen } from '../components/retro/retro-room-screen.tsx'
import { Button } from '../components/ui/button.tsx'
import { NameField } from '../components/ui/name-field.tsx'
import { useCopy } from '../hooks/use-copy.ts'
import { useRevealSequence } from '../hooks/use-reveal-sequence.ts'
import { useRoundConfetti } from '../hooks/use-round-confetti.ts'
import { findExtremeCards } from '../lib/round.ts'
import { useRoomStore } from '../stores/room-store.ts'

type CopyState = 'idle' | 'copied' | 'failed'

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

  return view.kind === 'retro' ? <RetroRoomScreen view={view} /> : <PokerRoomScreen view={view} />
}

// Mounted only once the first room:state arrived, so a reload on a revealed round shows the cards at once.
function PokerRoomScreen({ view }: { view: PokerRoomView }) {
  const copy = useCopy()
  const reduced = useReducedMotion() ?? false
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
  const [copyState, setCopyState] = useState<CopyState>('idle')

  const { countdown, revealed } = useRevealSequence(view.phase, view.round, reduced)
  const revealedView = view.phase === 'revealed' ? view : null
  const consensus = revealedView?.results.consensus ?? false
  const easterEgg = revealedView ? easterEggOfRevealedRound(revealedView) : null
  useRoundConfetti(easterEgg, consensus, view.round, revealed, reduced)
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

  const phaseLabel =
    countdown !== null
      ? copy.room.phase.revealing
      : view.phase === 'revealed'
        ? copy.room.phase.revealed
        : copy.room.phase.voting
  const connectedCount = view.participants.filter((participant) => participant.connected).length
  const extremes = revealedView ? findExtremeCards(view.cards, revealedView.votes) : null

  return (
    <div className="flex min-h-svh flex-col">
      <PageHeader
        round={view.round}
        copyState={copyState}
        onCopyLink={() => void copyRoomLink()}
        compact
      />
      <main className="page-width flex flex-1 flex-col">
        {!online && (
          <p
            role="status"
            className="mt-4 rounded-md border border-border-strong bg-surface px-4 py-2 text-[0.8125rem]"
          >
            {copy.room.offline}
          </p>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4 pt-4 min-[800px]:pt-5">
          <div>
            <p className="font-mono text-xs text-muted-foreground">
              {copy.room.atTheTable(connectedCount)}
            </p>
            <h1 className="mt-1 font-serif text-3xl leading-tight">{copy.room.title}</h1>
          </div>
          <span
            className="inline-flex items-center gap-2 rounded-sm border border-border px-3 py-2 text-[0.8125rem] text-primary"
            aria-live="polite"
          >
            <span
              className={`size-1.5 rounded-full bg-primary ${view.phase === 'voting' ? 'pulse-dot' : ''}`}
              aria-hidden="true"
            />
            {phaseLabel}
          </span>
        </div>
        <div className="my-auto grid items-center gap-6 py-2 min-[800px]:grid-cols-[minmax(0,1fr)_15rem]">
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
          />
          <ResultsPanel view={revealedView} revealed={revealed} />
        </div>
        <DeckStrip
          deck={view.deck}
          cards={view.cards}
          phase={view.phase}
          selected={view.viewerVote}
          onVote={(card) => void vote(card)}
        />
      </main>
      <PageFooter backToHome compact hideWhenShort />
      <RoundEasterEggOverlay
        easterEgg={easterEgg}
        round={view.round}
        active={revealed}
        card={votedCards[0] ?? ''}
        voters={votedCards.length}
        reducedMotion={reduced}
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
  if (status === 'not-found') {
    return (
      <StatusScreen
        title={copy.status.notFoundTitle}
        note={copy.status.notFoundNote}
        showNotFoundIllustration
        action={
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-md bg-primary px-6 font-semibold text-primary-foreground"
          >
            {copy.status.home}
          </Link>
        }
      />
    )
  }
  if (status === 'full') {
    return <StatusScreen title={copy.status.fullTitle} note={copy.status.fullNote} />
  }
  if (status === 'locked') {
    return <StatusScreen title={copy.status.lockedTitle} note={copy.status.lockedNote} />
  }
  if (status === 'banned') {
    return <StatusScreen title={copy.status.bannedTitle} note={copy.status.bannedNote} />
  }
  if (status === 'removed') {
    return <StatusScreen title={copy.status.removedTitle} note={copy.status.removedNote} />
  }
  if (status === 'error') {
    return (
      <StatusScreen
        title={copy.status.errorTitle}
        note={copy.status.errorNote}
        action={
          <Button variant="primary" onClick={() => void enterRoom(roomId)}>
            {copy.status.retry}
          </Button>
        }
      />
    )
  }
  return <JoinedRoom />
}
