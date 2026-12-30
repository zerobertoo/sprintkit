import { deckIsNumeric, hasPhase, PHASE, type PokerRoomView } from '@sprintkit/shared'
import { useCopy } from '../../../../hooks/use-copy.ts'
import { facilitatorShortcutFor } from '../../../../hooks/use-facilitator-shortcuts.ts'
import { useViewportHeight } from '../../../../hooks/use-narrow-screen.ts'
import { useTableAnnouncements } from '../../../../hooks/use-table-announcements.ts'
import { CARD_STEP } from '../../../../lib/card-script.ts'
import { CardNoteStrip } from '../../card-note-strip.tsx'
import { CardStepButton, useCardStep } from '../../card-script/card-step-button.tsx'
import { type GroupControlActions, GroupControls } from '../../group-controls.tsx'
import { Stat, VerdictAnnouncement } from '../../results-panel.tsx'
import { TableAnnouncements } from '../../table-announcements.tsx'
import {
  CountdownOverlay,
  FacilitatorActions,
  type TableCenterProps,
  TableInfoSlot,
  TableSignalLine,
  TableStatusLine,
  TableTitle,
} from '../../table-center.tsx'
import { ArtworksMenu } from './artworks-menu.tsx'
import { GroupsDisclosure } from './groups-disclosure.tsx'
import { ResultsDrawer } from './results-drawer.tsx'
import { ViewerChip, type ViewerChipActions } from './viewer-chip.tsx'

export type PovHudActions = GroupControlActions &
  ViewerChipActions &
  Pick<
    TableCenterProps,
    'onReveal' | 'onReset' | 'onStartTimer' | 'onStopTimer' | 'onSetLocked' | 'onSetGroups'
  > & {
    onSetCardNote: Parameters<typeof CardNoteStrip>[0]['onSave']
  }

interface PovHudProps {
  view: PokerRoomView
  revealed: boolean
  countdown: number | null
  consensus: boolean
  actions: PovHudActions
}

/** The room's controls laid over the stage. Every block keeps its place, so no state moves the scene. */
export function PovHud({ view, revealed, countdown, consensus, actions }: PovHudProps) {
  const copy = useCopy()
  const { reactions, moodHint, moodAnnouncement } = useTableAnnouncements(view)
  const isFacilitator = view.viewerId === view.facilitatorId
  const revealedView = hasPhase(view, PHASE.revealed) ? view : null
  const counting = countdown !== null
  const step = useCardStep(view)
  const split = useViewportHeight() < 800 && isFacilitator && view.groups.length > 0
  const cardStep = (
    <CardStepButton
      view={view}
      className="w-full"
      actions={{
        openTurn: actions.onOpenTurn,
        reveal: actions.onReveal,
        setFinal: actions.onSetFinal,
        newCard: actions.onNewCard,
      }}
    />
  )
  const center = { view, revealed, consensus, countdown, moodHint, ...actions, cardStep }

  return (
    <>
      <TableAnnouncements
        participants={view.participants}
        reactions={reactions}
        moodAnnouncement={moodAnnouncement}
      />
      <VerdictAnnouncement view={revealed ? revealedView : null} />

      <div
        data-hud-block
        className="absolute top-3 left-4 w-[min(20rem,calc(100%-23rem))] cursor-default select-text [&_span.font-mono]:sr-only"
      >
        <CardNoteStrip
          note={view.cardNote}
          isFacilitator={isFacilitator}
          onSave={actions.onSetCardNote}
        />
      </div>

      <div className="pointer-events-none absolute top-3 right-4 flex flex-col items-end gap-1 *:pointer-events-auto *:cursor-default">
        <div
          data-hud-block
          className="relative w-[20rem] rounded-2xl px-4 py-2 border border-border bg-surface text-foreground shadow-small-card [--on-table-muted:var(--muted-foreground)] [--on-table-primary:var(--primary)]"
        >
          <div
            className={`flex flex-col items-center text-center ${counting ? 'invisible' : ''}`}
            aria-hidden={counting}
          >
            <TableTitle {...center} />
            <TableStatusLine {...center} />
            <TableSignalLine {...center} />
            <TableInfoSlot {...center} />
          </div>
          {counting && <CountdownOverlay countdown={countdown} />}
        </div>
        {/* Reserved even while empty, so the reveal moves nothing. */}
        <div
          data-hud-summary
          data-hud-block
          className="pointer-events-none! flex h-11 w-[20rem] items-center justify-end gap-1"
        >
          {revealed && revealedView && deckIsNumeric(view.cards) && (
            <div className="flex h-11 flex-1 items-center justify-center gap-5 rounded-2xl border border-border bg-surface px-3 [&_.w-16]:w-auto [&_.text-3xl]:text-xl">
              <Stat label={copy.results.average} value={revealedView.results.average} />
              <Stat label={copy.results.median} value={revealedView.results.median} />
            </div>
          )}
          <div
            className={`pointer-events-auto relative ${deckIsNumeric(view.cards) ? '' : 'w-full'}`}
          >
            {/* A new round starts with the drawer closed. */}
            <ResultsDrawer
              key={view.round}
              view={view}
              revealed={revealed}
              compact={deckIsNumeric(view.cards)}
            />
          </div>
        </div>
      </div>

      <GroupsDisclosure
        split={split}
        hasGroups={view.groups.length > 0 || view.history.length > 0}
        needsValue={isFacilitator && step.kind === CARD_STEP.confirm && step.value === null}
      >
        <GroupControls
          view={view}
          isFacilitator={isFacilitator}
          resetShortcutActive={
            !counting && facilitatorShortcutFor('n', view.phase, false) === 'reset'
          }
          showStepButton={false}
          split={split}
          {...actions}
        />
      </GroupsDisclosure>

      <div
        data-hud-block
        className={`absolute right-4 bottom-(--hand-clearance) border border-border bg-surface text-foreground shadow-small-card [--on-table-muted:var(--muted-foreground)] [--on-table-primary:var(--primary)] flex w-56 cursor-default [&_fieldset]:right-0 [&_fieldset]:left-auto flex-col items-center gap-2 rounded-2xl p-2 ${
          counting ? 'invisible' : ''
        } ${isFacilitator || view.locked ? '' : 'hidden'}`}
      >
        <FacilitatorActions {...center} timerOpensUpward />
      </div>

      <ViewerChip view={view} reactions={reactions} actions={actions} />

      <ArtworksMenu isFacilitator={isFacilitator} />
    </>
  )
}
