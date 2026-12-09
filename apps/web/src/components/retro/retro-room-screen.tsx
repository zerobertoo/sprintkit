import { areCursorsActive, type RetroRoomView, type RetroStage } from '@sprintkit/shared'
import { ArrowRight, Lock, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useRetroLive } from '../../hooks/use-retro-live.ts'
import { useRetroThrows } from '../../hooks/use-retro-throws.ts'
import { useThrowPlayback } from '../../hooks/use-throw-playback.ts'
import { useTimerEndChime } from '../../hooks/use-timer-end-chime.ts'
import { buildRetroMarkdown } from '../../lib/retro-export.ts'
import { nextRetroStage, previousRetroStage } from '../../lib/retro-stage-flow.ts'
import {
  loadRetroViewMode,
  type RetroViewMode,
  resolveRetroViewMode,
  saveRetroViewMode,
} from '../../lib/retro-view-mode.ts'
import { votesLeft } from '../../lib/retro-votes.ts'
import { useRoomStore } from '../../stores/room-store.ts'
import { PageFooter, PageHeader } from '../poker/page-chrome.tsx'
import { TimerPicker } from '../poker/timer-controls.tsx'
import { Button } from '../ui/button.tsx'
import { RetroActionItems } from './retro-action-items.tsx'
import { RetroCanvas } from './retro-canvas.tsx'
import { RetroColumnView } from './retro-column.tsx'
import { RetroColumnEditor } from './retro-column-editor.tsx'
import { type ExportState, RetroExportButton } from './retro-export-button.tsx'
import { RetroPresenceBar } from './retro-presence-bar.tsx'
import { RetroRoomMenu } from './retro-room-menu.tsx'
import { RetroSongCard } from './retro-song-card.tsx'
import { RetroThrowLayer } from './retro-throw-layer.tsx'
import { RetroThrowTray } from './retro-throw-tray.tsx'
import { RetroTimerPanel } from './retro-timer-panel.tsx'
import { RetroViewToggle } from './retro-view-toggle.tsx'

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
  const moveRetroCard = useRoomStore((state) => state.moveRetroCard)
  const resizeRetroCard = useRoomStore((state) => state.resizeRetroCard)
  const groupRetroCard = useRoomStore((state) => state.groupRetroCard)
  const renameRetroGroup = useRoomStore((state) => state.renameRetroGroup)
  const moveRetroGroup = useRoomStore((state) => state.moveRetroGroup)
  const dissolveRetroGroup = useRoomStore((state) => state.dissolveRetroGroup)
  const setRetroCursorsEnabled = useRoomStore((state) => state.setRetroCursorsEnabled)
  const setRetroArrangeMode = useRoomStore((state) => state.setRetroArrangeMode)
  const setRetroSticker = useRoomStore((state) => state.setRetroSticker)
  const setRetroThrowsEnabled = useRoomStore((state) => state.setRetroThrowsEnabled)
  const throwRetroObject = useRoomStore((state) => state.throwRetroObject)
  const { events: thrownEvents, dismiss: dismissThrow } = useRetroThrows()
  const live = useRetroLive()
  useTimerEndChime(view.timer)
  const { muted, playback, toggleMuted } = useThrowPlayback()
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const [exportState, setExportState] = useState<ExportState>('idle')
  const resetExportState = useCallback(() => setExportState('idle'), [])
  const [editingColumns, setEditingColumns] = useState(false)
  const [chosenViewMode, setChosenViewMode] = useState(() => loadRetroViewMode(window.localStorage))
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth)
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const viewMode = resolveRetroViewMode(chosenViewMode, viewportWidth)
  function changeViewMode(mode: RetroViewMode) {
    setChosenViewMode(mode)
    saveRetroViewMode(window.localStorage, mode)
  }

  const isFacilitator = view.viewerId === view.facilitatorId
  const nextStage = nextRetroStage(view.stage)
  const previousStage = previousRetroStage(view.stage)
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
      untitledTopic: copy.retro.canvas.group.untitled,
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
            className="mt-4 rounded-md border border-border-strong bg-surface px-4 py-2 text-[0.8125rem]"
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
            <h1 className="mt-1 font-serif text-4xl leading-tight">{copy.retro.title}</h1>
          </div>
          <span
            className="inline-flex items-center gap-2 rounded-sm border border-border px-3 py-2 text-[0.8125rem] text-primary"
            aria-live="polite"
          >
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            {copy.retro.stage[view.stage]}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {isFacilitator && (
            <>
              {previousStage && (
                <Button variant="outline" onClick={() => void setRetroStage(previousStage)}>
                  <Undo2 className="size-4" aria-hidden="true" />
                  {copy.retro.previousStage[view.stage as Exclude<RetroStage, 'writing'>]}
                </Button>
              )}
              {nextStage && (
                <Button
                  variant="primary"
                  disabled={view.stage === 'writing' && view.cards.length === 0}
                  title={
                    view.stage === 'writing' && view.cards.length === 0
                      ? copy.retro.startVotingNeedsCards
                      : undefined
                  }
                  onClick={() => void setRetroStage(nextStage)}
                >
                  {copy.retro.nextStage[view.stage as Exclude<RetroStage, 'discussing'>]}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              )}
              {view.timer === null && (
                <TimerPicker
                  running={false}
                  onStart={(seconds) => void startTimer(seconds)}
                  onStop={() => void stopTimer()}
                />
              )}
              <RetroRoomMenu
                locked={view.locked}
                throwsEnabled={view.throwsEnabled}
                canEditColumns={view.stage === 'writing'}
                editingColumns={editingColumns}
                onToggleLocked={() => void setLocked(!view.locked)}
                onToggleThrows={() => void setRetroThrowsEnabled(!view.throwsEnabled)}
                arrangeMode={view.arrangeMode}
                cursorsEnabled={view.cursorsEnabled}
                onToggleCursors={() => void setRetroCursorsEnabled(!view.cursorsEnabled)}
                onToggleArrangeMode={() =>
                  void setRetroArrangeMode(
                    view.arrangeMode === 'everyone' ? 'facilitator' : 'everyone',
                  )
                }
                onToggleEditingColumns={() => setEditingColumns(!editingColumns)}
              />
            </>
          )}
          {!isFacilitator && view.locked && (
            <p className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
              <Lock className="size-3.5" aria-hidden="true" />
              {copy.lock.lockedNote}
            </p>
          )}
          <RetroViewToggle mode={viewMode} onChange={changeViewMode} />
        </div>

        {view.timer && (
          <div className="mt-4">
            <RetroTimerPanel
              timer={view.timer}
              isFacilitator={isFacilitator}
              onExtend={(seconds) => void extendTimer(seconds)}
              onStop={() => void stopTimer()}
            />
          </div>
        )}

        <p className="mt-3 text-[0.8125rem] text-muted-foreground">
          {copy.retro.stageHint[view.stage]}
          {!isFacilitator && ` ${copy.retro.waitingForFacilitator}`}
        </p>
        {view.stage === 'voting' && (
          <p className="mt-1 font-mono text-xs text-primary" aria-live="polite">
            {copy.retro.votesLeft(votesRemaining)}
          </p>
        )}

        <RetroThrowTray
          throwsEnabled={view.throwsEnabled}
          muted={muted}
          onToggleMuted={toggleMuted}
          onThrow={throwRetroObject}
        />

        {isFacilitator && view.stage === 'writing' && editingColumns && (
          <div className="mt-4">
            <RetroColumnEditor
              columns={view.columns}
              cardCountByColumn={cardCountByColumn}
              onAdd={(title) => void addRetroColumn(title)}
              onRename={(columnId, title) => void renameRetroColumn(columnId, title)}
              onMove={(columnId, toIndex) => void moveRetroColumn(columnId, toIndex)}
              onRemove={(columnId) => void removeRetroColumn(columnId)}
            />
          </div>
        )}

        <div
          className={`table-surface relative my-8 grid gap-0 rounded-[2rem] p-6 min-[800px]:p-10 ${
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
              composerOnly={viewMode === 'canvas'}
            />
          ))}
        </div>

        {viewMode === 'canvas' && (
          <RetroCanvas
            live={live}
            participants={view.participants}
            viewerId={view.viewerId}
            cursorsActive={areCursorsActive(view)}
            columns={view.columns}
            cards={view.cards}
            groups={view.groups}
            stage={view.stage}
            votesRemaining={votesRemaining}
            canArrange={
              (isFacilitator || view.arrangeMode === 'everyone') &&
              (view.stage === 'writing' || view.stage === 'discussing')
            }
            canModerate={isFacilitator}
            onMove={(cardId, x, y) => void moveRetroCard(cardId, x, y)}
            onResize={(cardId, width, height) => void resizeRetroCard(cardId, width, height)}
            onGroupCard={(cardId, target) => void groupRetroCard(cardId, target)}
            onRenameGroup={(groupId, title) => void renameRetroGroup(groupId, title)}
            onMoveGroup={(groupId, x, y) => void moveRetroGroup(groupId, x, y)}
            onDissolveGroup={(groupId) => void dissolveRetroGroup(groupId)}
            onEdit={(cardId, text) => void editRetroCard(cardId, text)}
            onDelete={(cardId) => void deleteRetroCard(cardId)}
            onVote={(cardId, voted) => void voteRetroCard(cardId, voted)}
            onSetVisibility={(cardId, anonymous) => void setRetroCardVisibility(cardId, anonymous)}
            onSetSticker={(cardId, kind, on) => void setRetroSticker(cardId, kind, on)}
          />
        )}

        <RetroActionItems
          items={view.actionItems}
          participants={view.participants}
          canModerate={isFacilitator}
          onAdd={(item) => void addRetroActionItem(item)}
          onUpdate={(item) => void updateRetroActionItem(item)}
          onDelete={(id) => void deleteRetroActionItem(id)}
        />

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
