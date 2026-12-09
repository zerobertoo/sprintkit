import {
  type BaseParticipantView,
  CANVAS_CARD_HEIGHT,
  CANVAS_CARD_WIDTH,
  CANVAS_GROUP_HEIGHT,
  CANVAS_GROUP_WIDTH,
  type CanvasPoint,
  clampGroupToCanvas,
  type GroupRetroCardPayload,
  type RetroCardView,
  type RetroColumnDef,
  type RetroGroupView,
  type RetroLiveItem,
  type RetroStage,
  type RetroStickerKind,
} from '@sprintkit/shared'
import { GripVertical, MoveDiagonal2 } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { type KeyboardEvent, type PointerEvent, useEffect, useId, useRef, useState } from 'react'
import { useCanvasCamera } from '../../hooks/use-canvas-camera.ts'
import { useCopy } from '../../hooks/use-copy.ts'
import type { useRetroLive } from '../../hooks/use-retro-live.ts'
import { clampScale, ZOOM_BUTTON_STEP } from '../../lib/retro-canvas-camera.ts'
import { type DropTarget, findDropTarget } from '../../lib/retro-canvas-drop-target.ts'
import {
  CANVAS_KEYBOARD_STEP,
  CANVAS_KEYBOARD_STEP_LARGE,
  dragPosition,
  moveByKey,
  worldSize,
} from '../../lib/retro-canvas-geometry.ts'
import { resizeByKey, resizeFromHandle } from '../../lib/retro-card-resize.ts'
import { RetroCanvasGroup } from './retro-canvas-group.tsx'
import { RetroCanvasToolbar } from './retro-canvas-toolbar.tsx'
import { RetroLiveLayer } from './retro-live-layer.tsx'
import { RetroStickyNote } from './retro-sticky-note.tsx'

interface RetroCanvasProps {
  live: ReturnType<typeof useRetroLive>
  participants: BaseParticipantView[]
  viewerId: string
  cursorsActive: boolean
  columns: RetroColumnDef[]
  cards: RetroCardView[]
  groups: RetroGroupView[]
  stage: RetroStage
  votesRemaining: number
  canArrange: boolean
  canModerate: boolean
  onMove: (cardId: string, x: number, y: number) => void
  onResize: (cardId: string, width: number, height: number) => void
  onGroupCard: (cardId: string, target: GroupRetroCardPayload['target']) => void
  onRenameGroup: (groupId: string, title: string) => void
  onMoveGroup: (groupId: string, x: number, y: number) => void
  onDissolveGroup: (groupId: string) => void
  onEdit: (cardId: string, text: string) => void
  onDelete: (cardId: string) => void
  onVote: (cardId: string, voted: boolean) => void
  onSetVisibility: (cardId: string, anonymous: boolean) => void
  onSetSticker: (cardId: string, kind: RetroStickerKind, on: boolean) => void
}

interface Carrying {
  cardId: string
  x: number
  y: number
}

interface CarryingGroup {
  groupId: string
  x: number
  y: number
}

const KEY_DIRECTIONS: Record<string, CanvasPoint> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

const KEYBOARD_PAN = 80
const KEYBOARD_PAN_LARGE = 320

function centerOfCard(point: CanvasPoint): CanvasPoint {
  return { x: point.x + CANVAS_CARD_WIDTH / 2, y: point.y + CANVAS_CARD_HEIGHT / 2 }
}

export function RetroCanvas({
  live,
  participants,
  viewerId,
  cursorsActive,
  columns,
  cards,
  groups,
  stage,
  votesRemaining,
  canArrange,
  canModerate,
  onMove,
  onResize,
  onGroupCard,
  onRenameGroup,
  onMoveGroup,
  onDissolveGroup,
  onEdit,
  onDelete,
  onVote,
  onSetVisibility,
  onSetSticker,
}: RetroCanvasProps) {
  const copy = useCopy()
  const frameRef = useRef<HTMLDivElement>(null)
  const [frameWidth, setFrameWidth] = useState(0)
  const [carrying, setCarrying] = useState<Carrying | null>(null)
  const [keyboardCarrying, setKeyboardCarrying] = useState<Carrying | null>(null)
  const [carryingGroup, setCarryingGroup] = useState<CarryingGroup | null>(null)
  const [resizing, setResizing] = useState<{
    cardId: string
    width: number
    height: number
  } | null>(null)
  const resizeRef = useRef<{ startX: number; startY: number; card: RetroCardView } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [hideCursors, setHideCursors] = useState(false)
  const reducedMotion = useReducedMotion() ?? false
  const worldRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ startX: number; startY: number; origin: Carrying } | null>(null)
  const groupDragRef = useRef<{
    startX: number
    startY: number
    origin: CarryingGroup
  } | null>(null)

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const observer = new ResizeObserver(() => setFrameWidth(frame.clientWidth))
    observer.observe(frame)
    setFrameWidth(frame.clientWidth)
    return () => observer.disconnect()
  }, [])

  const laneCount = columns.length
  const { unit, width, height: worldHeight } = worldSize(laneCount, frameWidth || 1)
  const hintId = useId()
  const camera = useCanvasCamera({
    viewportRef: frameRef,
    worldRef,
    world: { width, height: worldHeight },
    contentBounds: contentBoundsInPixels,
    reducedMotion,
  })
  const _scale = camera.cameraRef.current.scale

  function contentBoundsInPixels() {
    const boxes = [
      ...cards.map((card) => ({
        x: card.x,
        y: card.y,
        width: CANVAS_CARD_WIDTH,
        height: CANVAS_CARD_HEIGHT,
      })),
      ...groups.map((group) => ({
        x: group.x,
        y: group.y,
        width: CANVAS_GROUP_WIDTH,
        height: CANVAS_GROUP_HEIGHT,
      })),
    ]
    if (boxes.length === 0) return null
    const left = Math.min(...boxes.map((box) => box.x))
    const top = Math.min(...boxes.map((box) => box.y))
    const right = Math.max(...boxes.map((box) => box.x + box.width))
    const bottom = Math.max(...boxes.map((box) => box.y + box.height))
    return {
      x: left * unit,
      y: top * unit,
      width: (right - left) * unit,
      height: (bottom - top) * unit,
    }
  }

  const heldCard = carrying ?? keyboardCarrying
  const dropTarget: DropTarget | null = heldCard
    ? findDropTarget(centerOfCard(heldCard), heldCard.cardId, cards, groups)
    : null

  const groupOffset = carryingGroup
    ? (() => {
        const group = groups.find((candidate) => candidate.id === carryingGroup.groupId)
        return group
          ? { groupId: group.id, dx: carryingGroup.x - group.x, dy: carryingGroup.y - group.y }
          : null
      })()
    : null

  function positionOf(card: RetroCardView): { x: number; y: number } {
    if (carrying?.cardId === card.id) return carrying
    if (keyboardCarrying?.cardId === card.id) return keyboardCarrying
    if (groupOffset && card.groupId === groupOffset.groupId) {
      return { x: card.x + groupOffset.dx, y: card.y + groupOffset.dy }
    }
    return card
  }

  function groupPositionOf(group: RetroGroupView): { x: number; y: number } {
    return carryingGroup?.groupId === group.id ? carryingGroup : group
  }

  function settleCard(card: RetroCardView, dropped: CanvasPoint) {
    const target = findDropTarget(centerOfCard(dropped), card.id, cards, groups)
    if (target) {
      onGroupCard(card.id, target)
      if (target.kind === 'group') {
        const joined = groups.find((group) => group.id === target.groupId)
        setAnnouncement(
          copy.retro.canvas.group.joined(joined?.title || copy.retro.canvas.group.untitled),
        )
      } else {
        const partner = cards.find((candidate) => candidate.id === target.cardId)
        setAnnouncement(copy.retro.canvas.group.created(partner?.text ?? card.text))
      }
      return
    }
    if (card.groupId !== null) {
      onGroupCard(card.id, { kind: 'none', x: dropped.x, y: dropped.y })
      setAnnouncement(copy.retro.canvas.group.left(card.text))
      return
    }
    if (dropped.x === card.x && dropped.y === card.y) return
    onMove(card.id, dropped.x, dropped.y)
    setAnnouncement(copy.retro.canvas.cardMoved(card.text))
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>, card: RetroCardView) {
    if (!canArrange || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const origin = { cardId: card.id, x: card.x, y: card.y }
    dragRef.current = { startX: event.clientX, startY: event.clientY, origin }
    setCarrying(origin)
  }

  function continueDrag(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current
    if (!drag) return
    const next = dragPosition(
      drag.origin,
      { dx: event.clientX - drag.startX, dy: event.clientY - drag.startY },
      unit * camera.cameraRef.current.scale,
      laneCount,
    )
    setCarrying({ cardId: drag.origin.cardId, ...next })
    live.sendDrag({ card: drag.origin.cardId }, next)
  }

  function endDrag(card: RetroCardView) {
    const drag = dragRef.current
    dragRef.current = null
    if (drag) live.endDrag({ card: card.id })
    const dropped = carrying
    setCarrying(null)
    if (!drag || !dropped) return
    settleCard(card, dropped)
  }

  function sizeOf(card: RetroCardView): { width: number; height: number } {
    return resizing?.cardId === card.id ? resizing : card
  }

  function startResize(event: PointerEvent<HTMLButtonElement>, card: RetroCardView) {
    if (!canArrange || event.button !== 0) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    resizeRef.current = { startX: event.clientX, startY: event.clientY, card }
    setResizing({ cardId: card.id, width: card.width, height: card.height })
  }

  function continueResize(event: PointerEvent<HTMLButtonElement>) {
    const active = resizeRef.current
    if (!active) return
    const next = resizeFromHandle(
      active.card,
      { dx: event.clientX - active.startX, dy: event.clientY - active.startY },
      unit * camera.cameraRef.current.scale,
      laneCount,
    )
    setResizing({ cardId: active.card.id, ...next })
  }

  function endResize() {
    const active = resizeRef.current
    const final = resizing
    resizeRef.current = null
    setResizing(null)
    if (!active || !final) return
    if (final.width === active.card.width && final.height === active.card.height) return
    onResize(active.card.id, final.width, final.height)
    setAnnouncement(copy.retro.canvas.resized(active.card.text))
  }

  function handleResizeKey(event: KeyboardEvent<HTMLButtonElement>, card: RetroCardView) {
    if (!canArrange) return
    const next = resizeByKey(card, event.key, event.shiftKey, laneCount)
    if (!next) return
    event.preventDefault()
    onResize(card.id, next.width, next.height)
    setAnnouncement(copy.retro.canvas.resized(card.text))
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, card: RetroCardView) {
    if (!canArrange) return
    if (keyboardCarrying?.cardId !== card.id) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        setKeyboardCarrying({ cardId: card.id, x: card.x, y: card.y })
        setAnnouncement(copy.retro.canvas.grabbed(card.text))
      }
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setKeyboardCarrying(null)
      setAnnouncement(copy.retro.canvas.cancelled)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const dropped = keyboardCarrying
      setKeyboardCarrying(null)
      const target = findDropTarget(centerOfCard(dropped), card.id, cards, groups)
      if (target || card.groupId !== null) {
        settleCard(card, dropped)
      } else {
        onMove(card.id, dropped.x, dropped.y)
        setAnnouncement(copy.retro.canvas.dropped(card.text))
      }
      return
    }
    const next = moveByKey(keyboardCarrying, event.key, event.shiftKey, laneCount)
    if (next) {
      event.preventDefault()
      setKeyboardCarrying({ cardId: card.id, ...next })
      camera.panToKeepVisible({
        x: next.x * unit,
        y: next.y * unit,
        width: CANVAS_CARD_WIDTH * unit,
        height: CANVAS_CARD_HEIGHT * unit,
      })
    }
  }

  function startGroupDrag(event: PointerEvent<HTMLButtonElement>, group: RetroGroupView) {
    if (!canArrange || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const origin = { groupId: group.id, x: group.x, y: group.y }
    groupDragRef.current = { startX: event.clientX, startY: event.clientY, origin }
    setCarryingGroup(origin)
  }

  function continueGroupDrag(event: PointerEvent<HTMLButtonElement>) {
    const drag = groupDragRef.current
    if (!drag || !(unit > 0)) return
    const zoom = camera.cameraRef.current.scale
    const next = clampGroupToCanvas(
      {
        x: drag.origin.x + (event.clientX - drag.startX) / (unit * zoom),
        y: drag.origin.y + (event.clientY - drag.startY) / (unit * zoom),
      },
      laneCount,
    )
    setCarryingGroup({ groupId: drag.origin.groupId, ...next })
    live.sendDrag({ group: drag.origin.groupId }, next)
  }

  function endGroupDrag(group: RetroGroupView) {
    const dropped = carryingGroup
    if (groupDragRef.current) live.endDrag({ group: group.id })
    groupDragRef.current = null
    setCarryingGroup(null)
    if (!dropped || (dropped.x === group.x && dropped.y === group.y)) return
    onMoveGroup(group.id, dropped.x, dropped.y)
  }

  function reportCursor(event: PointerEvent<HTMLDivElement>) {
    const world = worldRef.current
    if (!cursorsActive || !world || !(unit > 0)) return
    // Stickers and picks are anonymous but their counts are public: a cursor resting on a card at the
    // moment a count changes would say who did it, and while dragging the card already shows the pointer.
    if (dragRef.current || groupDragRef.current) return
    if (
      (event.target as HTMLElement).closest('[data-live-key^="card:"], [data-live-key^="group:"]')
    ) {
      return
    }
    const box = world.getBoundingClientRect()
    // The box is already scaled and offset by the camera, so dividing by the zoom too gives lane units.
    const zoom = camera.cameraRef.current.scale
    live.sendCursor({
      x: (event.clientX - box.left) / (unit * zoom),
      y: (event.clientY - box.top) / (unit * zoom),
    })
  }

  function resolveRemoteDrag(item: RetroLiveItem) {
    if ('card' in item) {
      const card = cards.find((candidate) => candidate.id === item.card)
      return card ? { origin: { x: card.x, y: card.y }, followers: [`card:${card.id}`] } : null
    }
    const group = groups.find((candidate) => candidate.id === item.group)
    if (!group) return null
    const members = cards.filter((card) => card.groupId === group.id)
    return {
      origin: { x: group.x, y: group.y },
      followers: [`group:${group.id}`, ...members.map((card) => `card:${card.id}`)],
    }
  }

  function isHeldHere(key: string): boolean {
    return (
      key === `card:${carrying?.cardId}` ||
      key === `card:${keyboardCarrying?.cardId}` ||
      key === `group:${carryingGroup?.groupId}`
    )
  }

  function handleGroupKey(event: KeyboardEvent<HTMLButtonElement>, group: RetroGroupView) {
    const direction = KEY_DIRECTIONS[event.key]
    if (!direction || !canArrange) return
    event.preventDefault()
    const step = event.shiftKey ? CANVAS_KEYBOARD_STEP_LARGE : CANVAS_KEYBOARD_STEP
    const next = clampGroupToCanvas(
      { x: group.x + direction.x * step, y: group.y + direction.y * step },
      laneCount,
    )
    onMoveGroup(group.id, next.x, next.y)
  }

  function handleViewportKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === '+' || event.key === '=') zoomWith(ZOOM_BUTTON_STEP)
    else if (event.key === '-') zoomWith(1 / ZOOM_BUTTON_STEP)
    else if (event.key === '0') camera.reset()
    else if (event.key === '!' || (event.shiftKey && event.key === '1')) camera.fit()
    else if (KEY_DIRECTIONS[event.key]) {
      const direction = KEY_DIRECTIONS[event.key] as CanvasPoint
      const step = event.shiftKey ? KEYBOARD_PAN_LARGE : KEYBOARD_PAN
      camera.panByKeys(-direction.x * step, -direction.y * step)
    } else return
    event.preventDefault()
  }

  function zoomWith(factor: number) {
    camera.zoomBy(factor)
    setAnnouncement(
      copy.retro.canvas.camera.zoomed(
        Math.round(clampScale(camera.cameraRef.current.scale * factor) * 100),
      ),
    )
  }

  return (
    <div
      ref={frameRef}
      role="application"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the canvas takes keyboard shortcuts (+, -, 0, Shift+1), so it must be focusable
      tabIndex={0}
      aria-label={copy.retro.canvas.region}
      aria-describedby={hintId}
      onKeyDown={handleViewportKey}
      onPointerDown={camera.handlers.onPointerDown}
      onPointerMove={camera.handlers.onPointerMove}
      onPointerUp={camera.handlers.onPointerUp}
      onPointerCancel={camera.handlers.onPointerUp}
      className="table-surface relative m-0 my-8 h-[clamp(480px,75vh,900px)] min-w-0 touch-none overflow-clip rounded-[2rem] border-0 p-0 focus-visible:outline-2 focus-visible:outline-primary"
    >
      <p id={hintId} className="sr-only">
        {copy.retro.canvas.camera.hint}
      </p>
      <RetroCanvasToolbar
        percent={camera.percent}
        onZoomIn={() => zoomWith(ZOOM_BUTTON_STEP)}
        onZoomOut={() => zoomWith(1 / ZOOM_BUTTON_STEP)}
        onReset={camera.reset}
        onFit={camera.fit}
        showCursorToggle={cursorsActive}
        cursorsHidden={hideCursors}
        onToggleCursors={() => setHideCursors(!hideCursors)}
      />
      <div
        ref={worldRef}
        className="absolute top-0 left-0 origin-top-left"
        style={{ width, height: worldHeight }}
        onPointerMove={reportCursor}
      >
        <RetroLiveLayer
          bus={live.bus}
          unit={unit}
          participants={participants}
          viewerId={viewerId}
          showCursors={cursorsActive && !hideCursors}
          reducedMotion={reducedMotion}
          resolveDrag={resolveRemoteDrag}
          isHeldHere={isHeldHere}
          zoomRef={camera.cameraRef}
        />
        {columns.map((column, index) => (
          <div
            key={column.id}
            className="absolute top-0 bottom-0 not-first:border-l not-first:border-dashed not-first:border-table-ring"
            style={{ left: index * unit, width: unit }}
          >
            <h2 className="px-7 pt-7 font-serif text-xl leading-tight">{column.title}</h2>
          </div>
        ))}
        {groups.map((group) => (
          <RetroCanvasGroup
            key={group.id}
            group={group}
            place={groupPositionOf(group)}
            unit={unit}
            cardCount={cards.filter((card) => card.groupId === group.id).length}
            canArrange={canArrange}
            holding={carryingGroup?.groupId === group.id}
            dropActive={dropTarget?.kind === 'group' && dropTarget.groupId === group.id}
            onRename={onRenameGroup}
            onDissolve={onDissolveGroup}
            onGrab={(event) => startGroupDrag(event, group)}
            onCarry={continueGroupDrag}
            onRelease={() => endGroupDrag(group)}
            onCancel={() => {
              groupDragRef.current = null
              setCarryingGroup(null)
            }}
            onHandleKey={(event) => handleGroupKey(event, group)}
          />
        ))}
        {cards.map((card) => {
          const place = positionOf(card)
          const size = sizeOf(card)
          const holding = carrying?.cardId === card.id || keyboardCarrying?.cardId === card.id
          const inCarriedGroup = groupOffset?.groupId === card.groupId && card.groupId !== null
          const isPartner = dropTarget?.kind === 'card' && dropTarget.cardId === card.id
          return (
            <div
              key={card.id}
              data-live-key={`card:${card.id}`}
              className={`note-in group/card absolute rounded-sm focus-within:z-30 ${
                holding ? 'z-30' : 'z-10'
              } ${
                holding
                  ? 'shadow-card motion-safe:-rotate-1 motion-safe:scale-[1.04] motion-safe:transition-[transform,box-shadow] motion-safe:duration-150'
                  : inCarriedGroup
                    ? ''
                    : 'motion-safe:transition-[left,top,transform,box-shadow] motion-safe:duration-200 motion-safe:ease-out'
              } ${resizing?.cardId === card.id ? 'ring-2 ring-primary/50 ring-offset-2 ring-offset-transparent' : ''} ${
                isPartner ? 'outline-2 outline-primary outline-dashed' : ''
              }`}
              style={{
                left: place.x * unit,
                top: place.y * unit,
                width: size.width * unit,
                height: size.height * unit,
              }}
            >
              {canArrange && (
                <button
                  type="button"
                  aria-label={copy.retro.canvas.handle(card.text)}
                  title={copy.retro.canvas.handle(card.text)}
                  onPointerDown={(event) => startDrag(event, card)}
                  onPointerMove={continueDrag}
                  onPointerUp={() => endDrag(card)}
                  onPointerCancel={() => {
                    dragRef.current = null
                    setCarrying(null)
                  }}
                  onKeyDown={(event) => handleKey(event, card)}
                  className="absolute -top-3 left-1/2 z-10 inline-flex h-6 w-10 -translate-x-1/2 cursor-grab touch-none items-center justify-center rounded-full border border-border-strong bg-surface text-muted-foreground active:cursor-grabbing"
                >
                  <GripVertical className="size-3.5 rotate-90" aria-hidden="true" />
                </button>
              )}
              <RetroStickyNote
                card={card}
                columnIndex={columns.findIndex((column) => column.id === card.column)}
                stage={stage}
                votesRemaining={votesRemaining}
                canModerate={canModerate}
                onEdit={onEdit}
                onDelete={onDelete}
                onVote={onVote}
                onSetVisibility={onSetVisibility}
                onSetSticker={onSetSticker}
              />
              {canArrange && (
                <button
                  type="button"
                  aria-label={copy.retro.canvas.resizeHandle(card.text)}
                  title={copy.retro.canvas.resizeHandle(card.text)}
                  onPointerDown={(event) => startResize(event, card)}
                  onPointerMove={continueResize}
                  onPointerUp={endResize}
                  onPointerCancel={() => {
                    resizeRef.current = null
                    setResizing(null)
                  }}
                  onKeyDown={(event) => handleResizeKey(event, card)}
                  className="absolute -right-2 -bottom-2 z-20 inline-flex size-6 cursor-nwse-resize touch-none items-center justify-center rounded-full border border-border-strong bg-surface text-muted-foreground opacity-0 shadow-small-card transition-opacity focus-visible:opacity-100 group-hover/card:opacity-100 pointer-coarse:opacity-100"
                >
                  <MoveDiagonal2 className="size-3.5" aria-hidden="true" />
                </button>
              )}
              {isPartner && (
                <p className="absolute -bottom-5 left-0 font-mono text-xs text-primary">
                  {copy.retro.canvas.group.dropHint}
                </p>
              )}
            </div>
          )
        })}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  )
}
