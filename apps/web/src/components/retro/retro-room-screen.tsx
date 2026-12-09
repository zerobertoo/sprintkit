import { RETRO_STAGE_RULES, type RetroRoomView } from '@sprintkit/shared'
import { Lock } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useRetroThrows } from '../../hooks/use-retro-throws.ts'
import { useThrowPlayback } from '../../hooks/use-throw-playback.ts'
import { useTimerEndChime } from '../../hooks/use-timer-end-chime.ts'
import { buildRetroMarkdown } from '../../lib/retro-export.ts'
import { votesLeft } from '../../lib/retro-votes.ts'
import { useRoomStore } from '../../stores/room-store.ts'
import { PageFooter, PageHeader } from '../poker/page-chrome.tsx'
import { RetroActionItems } from './retro-action-items.tsx'
import { RetroColumnView } from './retro-column.tsx'
import { RetroColumnEditor } from './retro-column-editor.tsx'
import { type ExportState, RetroExportButton } from './retro-export-button.tsx'
import { RetroPhaseHeader } from './retro-phase-header.tsx'
import { RetroPresenceBar } from './retro-presence-bar.tsx'
import { RetroRoomMenu } from './retro-room-menu.tsx'
import { RetroSongCard } from './retro-song-card.tsx'
import { RetroSummary } from './retro-summary.tsx'
import { RetroThrowLayer } from './retro-throw-layer.tsx'
import { RetroThrowTray } from './retro-throw-tray.tsx'
import { RetroTimerControl, RetroTimerGuest } from './retro-timer-control.tsx'

type CopyState = 'idle' | 'copied' | 'failed'

export function RetroRoomScreen({ view }: { view: RetroRoomView }) {
  const copy = useCopy()
  const online = useRoomStore((state) => state.online)
  const addRetroCard = useRoomStore((state) => state.addRetroCard)
  const editRetroCard = useRoomStore((state) => state.editRetroCard)
  const deleteRetroCard = useRoomStore((state) => state.deleteRetroCard)
  const setRetroCardVisibility = useRoomStore((state) => state.setRetroCardVisibility)
  const updateRetroDraft = useRoomStore((state) => state.updateRetroDraft)
  const clearRetroDraft = useRoomStore((state) => state.clearRetroDraft)
  // Stable references: the column's debouncer and cleanup effect depend on them.
  const sendDraft = useCallback(
    (columnId: string, text: string, anonymous: boolean) =>
      void updateRetroDraft(columnId, text, anonymous),
    [updateRetroDraft],
  )
  const clearDraft = useCallback(
    (columnId: string) => void clearRetroDraft(columnId),
    [clearRetroDraft],
  )
  const setRetroStage = useRoomStore((state) => state.setRetroStage)
  const addRetroColumn = useRoomStore((state) => state.addRetroColumn)
  const renameRetroColumn = useRoomStore((state) => state.renameRetroColumn)
  const moveRetroColumn = useRoomStore((state) => state.moveRetroColumn)
  const removeRetroColumn = useRoomStore((state) => state.removeRetroColumn)
  const voteRetroCard = useRoomStore((state) => state.voteRetroCard)
  const setRetroColumnTone = useRoomStore((state) => state.setRetroColumnTone)
  const startTimer = useRoomStore((state) => state.startTimer)
  const stopTimer = useRoomStore((state) => state.stopTimer)
  const extendTimer = useRoomStore((state) => state.extendTimer)
  const setRetroSong = useRoomStore((state) => state.setRetroSong)
  const setRetroSongPlayback = useRoomStore((state) => state.setRetroSongPlayback)
  const removeParticipant = useRoomStore((state) => state.removeParticipant)
  const setLocked = useRoomStore((state) => state.setLocked)
  const regenerateAvatar = useRoomStore((state) => state.regenerateAvatar)
  const addRetroActionItem = useRoomStore((state) => state.addRetroActionItem)
  const updateRetroActionItem = useRoomStore((state) => state.updateRetroActionItem)
  const deleteRetroActionItem = useRoomStore((state) => state.deleteRetroActionItem)
  const setRetroSticker = useRoomStore((state) => state.setRetroSticker)
  const setRetroThrowsEnabled = useRoomStore((state) => state.setRetroThrowsEnabled)
  const throwRetroObject = useRoomStore((state) => state.throwRetroObject)
  const { events: thrownEvents, dismiss: dismissThrow } = useRetroThrows()
  useTimerEndChime(view.timer)
  const { muted, playback, toggleMuted } = useThrowPlayback()
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const [exportState, setExportState] = useState<ExportState>('idle')
  const resetExportState = useCallback(() => setExportState('idle'), [])
  const [editingColumns, setEditingColumns] = useState(false)

  const stageRules = RETRO_STAGE_RULES[view.stage]
  const isFacilitator = view.viewerId === view.facilitatorId
  const votesRemaining = votesLeft(view.cards)
  const cardCountByColumn: Record<string, number> = {}
  for (const card of view.cards) {
    cardCountByColumn[card.column] = (cardCountByColumn[card.column] ?? 0) + 1
  }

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

  async function exportMarkdown() {
    const markdown = buildRetroMarkdown(view, {
      title: copy.export.heading,
      anonymous: copy.retro.noAuthor,
      votes: copy.retro.votesOf,
      song: copy.export.songHeading,
      topics: copy.export.topicsHeading,
      untitledTopic: copy.retro.untitledTopic,
      actions: copy.retro.actions.heading,
      noOwner: copy.retro.actions.noOwner,
    })
    try {
      await navigator.clipboard.writeText(markdown)
      setExportState('done')
    } catch {
      setExportState('failed')
    }
  }

  return (
    <div className="flex min-h-svh flex-col">
      <PageHeader
        copyState={copyState}
        onCopyLink={() => void copyRoomLink()}
        actions={
          <RetroExportButton
            state={exportState}
            onExport={() => void exportMarkdown()}
            onReset={resetExportState}
          />
        }
      />
      <main className="page-width flex-1">
        {!online && (
          <p
            role="status"
            className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-40 max-w-[calc(100vw-6.5rem)] rounded-md border border-border-strong bg-surface px-4 py-2 text-[0.8125rem] shadow-small-card"
          >
            {copy.room.offline}
          </p>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4 pt-8">
          <div className="min-w-0">
            <RetroPresenceBar
              participants={view.participants}
              viewerId={view.viewerId}
              facilitatorId={view.facilitatorId}
              onRemove={(participantId) => void removeParticipant(participantId)}
              onRegenerateAvatar={() => void regenerateAvatar()}
            />
            <p className="mt-3 flex items-center gap-2 font-mono text-[0.625rem] text-muted-foreground">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              {copy.retro.eyebrow}
            </p>
            <h1 className="mt-2 font-serif text-4xl leading-tight">{copy.retro.tagline}</h1>
            <p className="mt-1 text-[0.8125rem] text-muted-foreground">{copy.retro.subtitle}</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-[5px] border border-border px-3 py-2 text-[0.6875rem] whitespace-nowrap text-primary">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            {copy.retro.stage[view.stage]}
          </span>
        </div>

        <RetroPhaseHeader
          stage={view.stage}
          isFacilitator={isFacilitator}
          cardCount={view.cards.length}
          voteCount={view.cards.reduce((total, card) => total + card.voteCount, 0)}
          online={view.participants.filter(({ connected }) => connected).length}
          votesRemaining={votesRemaining}
          onChangeStage={(stage) => void setRetroStage(stage)}
        />

        <div className="my-4 flex min-h-11 flex-wrap items-center gap-3">
          {isFacilitator && (
            <>
              <RetroTimerControl
                timer={view.timer}
                onStart={(seconds) => void startTimer(seconds)}
                onExtend={(seconds) => void extendTimer(seconds)}
                onStop={() => void stopTimer()}
              />
              <RetroRoomMenu
                locked={view.locked}
                throwsEnabled={view.throwsEnabled}
                canEditColumns={stageRules.canAuthorCards}
                editingColumns={editingColumns}
                onToggleLocked={() => void setLocked(!view.locked)}
                onToggleThrows={() => void setRetroThrowsEnabled(!view.throwsEnabled)}
                onToggleEditingColumns={() => setEditingColumns(!editingColumns)}
              />
            </>
          )}
          {!isFacilitator && view.timer && <RetroTimerGuest timer={view.timer} />}
          {!isFacilitator && view.locked && (
            <p className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
              <Lock className="size-3.5" aria-hidden="true" />
              {copy.lock.lockedNote}
            </p>
          )}
        </div>

        <RetroThrowTray
          throwsEnabled={view.throwsEnabled}
          muted={muted}
          onToggleMuted={toggleMuted}
          onThrow={throwRetroObject}
        />

        {isFacilitator && stageRules.canAuthorCards && editingColumns && (
          <div className="mb-4">
            <RetroColumnEditor
              columns={view.columns}
              cardCountByColumn={cardCountByColumn}
              onAdd={(title) => void addRetroColumn(title)}
              onRename={(columnId, title) => void renameRetroColumn(columnId, title)}
              onMove={(columnId, toIndex) => void moveRetroColumn(columnId, toIndex)}
              onRemove={(columnId) => void removeRetroColumn(columnId)}
              onSetTone={(columnId, tone) => void setRetroColumnTone(columnId, tone)}
            />
          </div>
        )}

        {stageRules.showsSummary && (
          <RetroSummary
            columns={view.columns}
            cards={view.cards}
            online={view.participants.filter(({ connected }) => connected).length}
          />
        )}

        <div
          hidden={stageRules.showsSummary}
          className={`mb-9 grid items-start gap-4 ${
            view.columns.length === 1 ? '' : 'min-[800px]:grid-cols-2'
          } ${view.columns.length > 2 ? 'min-[1200px]:grid-cols-3' : ''}`}
        >
          {view.columns.map((column) => (
            <RetroColumnView
              key={column.id}
              column={column}
              cards={view.cards.filter((card) => card.column === column.id)}
              drafts={view.drafts.filter((draft) => draft.column === column.id)}
              onDraftChange={sendDraft}
              onDraftClear={clearDraft}
              stage={view.stage}
              votesRemaining={votesRemaining}
              canModerate={isFacilitator}
              onAdd={(target, text, anonymous) => void addRetroCard(target, text, anonymous)}
              onEdit={(cardId, text) => void editRetroCard(cardId, text)}
              onDelete={(cardId) => void deleteRetroCard(cardId)}
              onVote={(cardId, voted) => void voteRetroCard(cardId, voted)}
              onSetVisibility={(cardId, anonymous) =>
                void setRetroCardVisibility(cardId, anonymous)
              }
              onSetSticker={(cardId, kind, on) => void setRetroSticker(cardId, kind, on)}
            />
          ))}
        </div>

        {stageRules.showsActionItems && (
          <RetroActionItems
            items={view.actionItems}
            participants={view.participants}
            canModerate={isFacilitator}
            onAdd={(item) => void addRetroActionItem(item)}
            onUpdate={(item) => void updateRetroActionItem(item)}
            onDelete={(id) => void deleteRetroActionItem(id)}
          />
        )}

        <RetroSongCard
          song={view.song}
          isFacilitator={isFacilitator}
          onSet={(song) => void setRetroSong(song)}
          onPlayback={(playing, positionMs) => void setRetroSongPlayback(playing, positionMs)}
        />
      </main>
      <PageFooter backToHome />
      <RetroThrowLayer events={thrownEvents} playback={playback} onDone={dismissThrow} />
    </div>
  )
}
