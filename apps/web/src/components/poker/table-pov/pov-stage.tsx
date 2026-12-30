import { Canvas, useFrame } from '@react-three/fiber'
import { hasPhase, PHASE, type PokerRoomView, THROW_AIM } from '@sprintkit/shared'
import { LocateFixed, SquareUserRound } from 'lucide-react'
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useAimThrow } from '../../../hooks/use-aim-throw.ts'
import { useCopy } from '../../../hooks/use-copy.ts'
import { useEndAimingWithTable } from '../../../hooks/use-end-aiming-with-table.ts'
import { useMotionLevel } from '../../../hooks/use-motion-level.ts'
import { type PovThrow, usePovThrows } from '../../../hooks/use-pov-throws.ts'
import { useTabVisible } from '../../../hooks/use-tab-visible.ts'
import { useThrowPlayback } from '../../../hooks/use-throw-playback.ts'
import { useVoteShortcuts } from '../../../hooks/use-vote-shortcuts.ts'
import { MAX_AMBIENT_SEATS } from '../../../lib/ambient-life.ts'
import { drinkOf } from '../../../lib/drink.ts'
import {
  DECK_ACCESS_BY_TURN_STATE,
  isParticipantInTurn,
  needsGroupPick,
  viewerTurnState,
} from '../../../lib/group-turn.ts'
import { turnHintOf } from '../../../lib/mood-hint.ts'
import type { ExtremeCards } from '../../../lib/round.ts'
import { type SeatActionHandlers, seatAimOf } from '../../../lib/seat-actions.ts'
import {
  clampLook,
  lookAfterDrag,
  lookAfterKey,
  RECENTRE_KEY,
} from '../../../lib/table-pov/camera.ts'
import { FRAME_RATE, frameRateFor } from '../../../lib/table-pov/frame-policy.ts'
import { disposeGpuCaches } from '../../../lib/table-pov/gpu-cache.ts'
import { HAND_CARD_ASPECT, handLayout } from '../../../lib/table-pov/hand-layout.ts'
import { createOffscreenChannel } from '../../../lib/table-pov/offscreen-channel.ts'
import type { PovSeat } from '../../../lib/table-pov/seating.ts'
import { impactSecondsOf } from '../../../lib/table-pov/throw-motion.ts'
import { povSeatsOnStage } from '../../../lib/table-pov/viewer-card.ts'
import { isAiming } from '../../../lib/throws/aiming.ts'
import { THROW_PLAYBACK } from '../../../lib/throws/motion-preference.ts'
import { useAimingStore } from '../../../stores/aiming-store.ts'
import { useThemeStore } from '../../../stores/theme-store.ts'
import { Button } from '../../ui/button.tsx'
import { AimTargetOverlay } from '../aim-target-overlay.tsx'
import { GroupPrompt } from '../group-prompt.tsx'
import { PokerThrowLayer } from '../poker-throw-layer.tsx'
import { ContextLossWatch } from '../table3d/context-loss-watch.tsx'
import { HandButtons } from './hud/hand-buttons.tsx'
import { OffscreenCounters } from './hud/offscreen-counters.tsx'
import { SeatTags } from './hud/seat-tags.tsx'
import { createPovControls } from './pov-controls.ts'
import { PovLoading } from './pov-loading.tsx'
import { CameraRig } from './scene/camera-rig.tsx'
import { Cards } from './scene/cards.tsx'
import { Character } from './scene/character.tsx'
import { FeltProjector } from './scene/felt-projector.tsx'
import { FlyingThrows } from './scene/flying-throws.tsx'
import { FrameDriver, type MotionFlag } from './scene/frame-driver.tsx'
import { PovRoom } from './scene/room.tsx'
import { SceneWarmup } from './scene/scene-warmup.tsx'
import { PovTable } from './scene/table.tsx'
import { TagProjector } from './scene/tag-projector.tsx'
import { ViewerDrink } from './scene/viewer-drink.tsx'
import { ViewerMirror } from './scene/viewer-mirror.tsx'

export interface PovStageProps {
  view: PokerRoomView
  revealed: boolean
  consensus: boolean
  height: number
  extremes: ExtremeCards | null
  actions: PovStageActions
  children: ReactNode
}

export interface PovStageActions extends SeatActionHandlers {
  onPickOwnGroup: (groupId: string | null) => void
  onVote: (card: string | null) => void
}

function Lights({ dark, shadows }: { dark: boolean; shadows: boolean }) {
  return (
    <>
      <hemisphereLight args={['#fff4dc', dark ? '#6a5644' : '#8a7560', dark ? 1.7 : 1.8]} />
      <directionalLight position={[2, 4, 4]} intensity={dark ? 0.9 : 0.8} />
      <spotLight
        position={[0, 2.7, 0]}
        angle={1.2}
        penumbra={0.8}
        decay={0}
        intensity={dark ? 2.2 : 0.9}
        color="#ffe3ad"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
    </>
  )
}

const throwStartsOf = (flights: readonly PovThrow[], participantId: string) =>
  flights
    .filter((flight) => flight.event.throwerId === participantId)
    .map((flight) => flight.startedAt)

const hitMomentsOf = (flights: readonly PovThrow[], participantId: string) =>
  flights
    .filter(
      ({ event }) => event.aim.type === THROW_AIM.seat && event.aim.participantId === participantId,
    )
    .map(({ event, startedAt }) => startedAt + impactSecondsOf(event.kind) * 1000)

// The browser test reads the cost of a frame from here.
function DrawCallProbe({ stage }: { stage: RefObject<HTMLElement | null> }) {
  useFrame(({ gl }) => {
    if (stage.current) stage.current.dataset.drawCalls = String(gl.info.render.calls)
  })
  return null
}

// Loaded on demand, like the rest of three: a room that stays in 2D never downloads it.
export default function PovStage({
  view,
  revealed,
  consensus,
  height,
  extremes,
  actions,
  children,
}: PovStageProps) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  const tabVisible = useTabVisible()
  const dark = useThemeStore((state) => state.dark)
  const count = view.participants.length
  const colleagues = view.participants.filter((participant) => participant.id !== view.viewerId)
  const [tagElements] = useState(() => new Map<string, HTMLLIElement>())
  const votes = revealed && hasPhase(view, PHASE.revealed) ? view.votes : null
  const viewer = view.participants.find((participant) => participant.id === view.viewerId)
  const players = viewer ? [viewer, ...colleagues] : colleagues
  const [offscreen] = useState(createOffscreenChannel)
  const [handButtons] = useState(() => new Map<string, HTMLElement>())
  const [raised, setRaised] = useState<number | null>(null)
  const [mirrorOpen, setMirrorOpen] = useState(false)
  const [stageWidth, setStageWidth] = useState(0)
  const open = view.phase === PHASE.voting
  const { cardsVisible, cardsEnabled } = DECK_ACCESS_BY_TURN_STATE[viewerTurnState(view)]
  const canPlay = open && cardsEnabled
  const [compiled, setCompiled] = useState(false)
  const [shown, setShown] = useState(false)
  useVoteShortcuts(view.cards, view.viewerVote, canPlay && shown, actions.onVote)
  const aiming = useAimingStore((state) => state.aiming)
  const throwAt = useAimThrow()
  useEndAimingWithTable(view.throwsEnabled)
  const feltTarget = useRef<HTMLDivElement>(null)
  const aimContext = { aiming, viewerId: view.viewerId, copy: copy.throws, onThrow: throwAt }
  const layout = handLayout(view.cards.length, { width: stageWidth, height })
  const seats = povSeatsOnStage(count, { width: stageWidth, height }, view.cards.length)
  const handClearancePx = layout.cardWidthPx * HAND_CARD_ASPECT * 1.2 + 28
  let notice: ReactNode = null
  if (!open) notice = copy.deck.closed
  else if (needsGroupPick(view)) {
    notice = <GroupPrompt view={view} onPick={actions.onPickOwnGroup} />
  } else if (!cardsEnabled) notice = turnHintOf(view, copy)

  useLayoutEffect(() => {
    const node = stage.current
    if (!node) return
    const measure = () => setStageWidth(node.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const stage = useRef<HTMLElement>(null)
  // The next stage builds its own renderer, which would otherwise keep this one alive.
  useEffect(() => disposeGpuCaches, [])
  // A slow device gets a lighter scene before it loses the stage.
  const [reduced, setReduced] = useState(false)
  const [uncovered, setUncovered] = useState(false)
  const markCompiled = useCallback(() => setCompiled(true), [])
  const markShown = useCallback(() => setShown(true), [])
  const [motion] = useState<MotionFlag>(() => ({ moving: false }))
  const { playback } = useThrowPlayback({ calm })
  const throwsIn3d = playback === THROW_PLAYBACK.full
  const { flights, release } = usePovThrows(throwsIn3d && shown && tabVisible)
  const colleagueSeats = new Map(
    colleagues.map(({ id }, index) => [id, seats[index + 1] as PovSeat]),
  )
  const idle = !calm && !reduced && count <= MAX_AMBIENT_SEATS
  const frameRate = frameRateFor({ hasIdleMotion: idle, calm, tabVisible })
  const dragFrom = useRef<{ x: number; y: number } | null>(null)
  // The browser test reads the turn of the head from this attribute.
  const [controls] = useState(() =>
    createPovControls((look) => {
      const yaw = Math.round(look.yaw * 100) / 100 + 0
      if (stage.current) stage.current.dataset.lookYaw = yaw.toFixed(2)
    }),
  )

  useEffect(() => {
    const release = () => {
      dragFrom.current = null
    }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
    }
  }, [])

  function handleKeyDown(event: KeyboardEvent) {
    // A control inside the stage keeps its own arrow keys.
    if (event.target !== event.currentTarget) return
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const look = lookAfterKey(controls.look, event.key)
    if (!look) return
    event.preventDefault()
    controls.setLook(look)
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    // A context menu can swallow the pointerup.
    if (event.buttons === 0) dragFrom.current = null
    const from = dragFrom.current
    if (!from) return
    controls.setLook(lookAfterDrag(controls.look, event.clientX - from.x, event.clientY - from.y))
    dragFrom.current = { x: event.clientX, y: event.clientY }
  }

  return (
    <>
      {/* Outside the stage: inside a size container, "fixed" would measure from it, not the screen. */}
      {/* The flat layer covers calm viewers, and everyone while the room is still loading. */}
      <PokerThrowLayer view={view} accepting={!(throwsIn3d && shown)} />
      <section
        ref={stage}
        data-pov-stage
        data-consensus={(revealed && consensus) || undefined}
        data-look-yaw="0.00"
        data-throws={flights.length}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the stage takes the arrow keys, so it has to be focusable
        tabIndex={0}
        aria-label={copy.pov.stage}
        className="group @container relative w-full cursor-grab touch-none overflow-clip outline-none select-none active:cursor-grabbing"
        style={
          {
            height,
            '--stage-height': `${height}px`,
            '--hand-clearance': `${handClearancePx}px`,
            // The aim bar floats above this.
            '--deck-height': 'var(--hand-clearance)',
            // Between the viewer chip and the facilitator's controls, which sit at the same height.
            '--aim-bar-max-width': 'max(16rem, calc(100cqw - 32rem))',
          } as CSSProperties
        }
        onKeyDown={handleKeyDown}
        onPointerDown={(event) => {
          if (event.isPrimary && event.button === 0 && event.target instanceof HTMLCanvasElement) {
            dragFrom.current = { x: event.clientX, y: event.clientY }
          }
        }}
        onPointerMove={handlePointerMove}
      >
        {/* nothing under the loading cover takes the focus */}
        <div className="contents" inert={!shown}>
          <div aria-hidden="true" className="absolute inset-0">
            <Canvas
              shadows="percentage"
              // the theme dissolve uses the stencil to leave the sky out
              gl={{ stencil: true }}
              dpr={reduced ? 1 : [1, 1.5]}
              frameloop={!compiled || frameRate === FRAME_RATE.paused ? 'never' : 'demand'}
              camera={{ near: 0.05, far: 60 }}
            >
              <ContextLossWatch />
              <FrameDriver rate={frameRate} motion={motion} onReduce={() => setReduced(true)} />
              <CameraRig
                count={count}
                controls={controls}
                calm={calm}
                motion={motion}
                hitsAt={hitMomentsOf(flights, view.viewerId)}
              />
              <Lights dark={dark} shadows={!reduced} />
              <PovRoom count={count} dark={dark} />
              <PovTable
                count={count}
                dark={dark}
                brand={copy.brand}
                consensus={revealed && consensus}
              />
              {colleagues.map((participant, index) => (
                <Character
                  key={participant.id}
                  participantId={participant.id}
                  // Seat 0 is the viewer's own, which the camera occupies.
                  seat={seats[index + 1] as PovSeat}
                  seed={participant.avatarSeed}
                  drink={drinkOf(participant)}
                  connected={participant.connected}
                  thinking={
                    view.phase === PHASE.voting &&
                    participant.connected &&
                    !participant.hasVoted &&
                    isParticipantInTurn(view, participant)
                  }
                  idle={idle}
                  calm={calm}
                  dark={dark}
                  motion={motion}
                  throwsAt={throwStartsOf(flights, participant.id)}
                  hitsAt={hitMomentsOf(flights, participant.id)}
                />
              ))}
              <FlyingThrows
                flights={flights}
                count={count}
                viewerId={view.viewerId}
                seats={colleagueSeats}
                motion={motion}
                onDone={release}
              />
              {viewer && <ViewerDrink count={count} drink={drinkOf(viewer)} dark={dark} />}
              {viewer && cardsVisible && stageWidth > 0 && (
                <Cards
                  view={view}
                  players={players}
                  seats={seats}
                  votes={votes}
                  extremes={extremes}
                  calm={calm}
                  motion={motion}
                  hand={{
                    layout,
                    raised,
                    enabled: canPlay,
                    lowered: !canPlay,
                    buttons: handButtons,
                  }}
                />
              )}
              <SceneWarmup compiled={compiled} onCompiled={markCompiled} onShown={markShown} />
              <DrawCallProbe stage={stage} />
              {/* After the probe, which would otherwise read the calls of the mirror's picture. */}
              {viewer && mirrorOpen && (
                <ViewerMirror
                  count={count}
                  seed={viewer.avatarSeed}
                  dark={dark}
                  deckSize={view.cards.length}
                  stage={stage}
                />
              )}
              <FeltProjector count={count} target={feltTarget} bottomInset={handClearancePx} />
              <TagProjector
                seats={colleagues.map(({ id }, index) => ({
                  id,
                  seat: seats[index + 1] as PovSeat,
                }))}
                elements={tagElements}
                offscreen={offscreen}
              />
            </Canvas>
          </div>
          <div
            ref={feltTarget}
            data-throw-table
            className="pointer-events-none absolute top-0 left-0 isolate z-0"
          >
            {isAiming(aiming) && (
              <AimTargetOverlay
                shaped
                label={copy.throws.atTable}
                onAim={() => void throwAt({ type: THROW_AIM.table })}
              />
            )}
            {/* Always there, so the projector can shape it before the aiming starts. */}
            <svg
              aria-hidden="true"
              className={`absolute inset-0 size-full fill-primary/5 stroke-2 stroke-primary [stroke-dasharray:6_5] peer-hover:fill-primary/15 peer-focus-visible:stroke-foreground peer-focus-visible:stroke-[3px] peer-focus-visible:[stroke-dasharray:none] ${isAiming(aiming) ? '' : 'hidden'}`}
            >
              <polygon />
            </svg>
          </div>
          <SeatTags
            aimOf={(participant) => seatAimOf(aimContext, participant)}
            view={view}
            colleagues={colleagues}
            votes={votes}
            actions={actions}
            register={(participantId, element) => {
              if (element) tagElements.set(participantId, element)
              else tagElements.delete(participantId)
            }}
          />

          <OffscreenCounters
            channel={offscreen}
            colleagues={colleagues}
            leftPanel={view.groups.length > 0 || view.history.length > 0}
            onLook={(side) => {
              const { yaw, pitch } = controls.look
              controls.setLook(clampLook({ yaw: yaw + (side === 'left' ? 0.6 : -0.6), pitch }))
            }}
          />

          {cardsVisible && (
            <HandButtons
              cards={view.cards}
              cardWidth={layout.cardWidthPx}
              selected={view.viewerVote}
              enabled={canPlay}
              notice={notice}
              onVote={actions.onVote}
              onRaise={setRaised}
              onKeyboardFocus={() => controls.setLook({ yaw: 0, pitch: 0 })}
              buttons={handButtons}
            />
          )}
          {children}
          {/* An outline on the section itself would be painted under the canvas. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden ring-2 ring-primary ring-inset group-focus-visible:block"
          />
          {/* Above the artworks button: beside it, a narrow stage would put it under the hand. */}
          <Button
            data-hud-block
            variant="outline"
            size="icon"
            className="absolute bottom-16 left-4 rounded-full bg-surface aria-pressed:bg-accent"
            aria-label={copy.pov.mirror}
            title={copy.pov.mirror}
            aria-pressed={mirrorOpen}
            onClick={() => setMirrorOpen((open) => !open)}
          >
            <SquareUserRound className="size-4" aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="absolute right-4 bottom-4 rounded-full bg-surface"
            aria-label={copy.pov.recentre}
            title={copy.pov.recentre}
            onClick={() => {
              const look = lookAfterKey(controls.look, RECENTRE_KEY)
              if (look) controls.setLook(look)
            }}
          >
            <LocateFixed className="size-4" aria-hidden="true" />
          </Button>
        </div>
        {/* calm takes the cover off at once, with no fade to wait for */}
        {!(shown && (calm || uncovered)) && (
          <PovLoading leaving={shown} onGone={() => setUncovered(true)} />
        )}
      </section>
    </>
  )
}
