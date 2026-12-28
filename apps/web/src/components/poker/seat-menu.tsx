import type { RoomGroup } from '@sprintkit/shared'
import { Crown, MoreHorizontal, Users, UserX } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useCopy } from '../../hooks/use-copy.ts'
import { sideMargins } from '../../lib/side-margins.ts'
import { Button } from '../ui/button.tsx'
import { GroupChoiceList } from './group-choice-list.tsx'

type MenuStep = 'closed' | 'options' | 'confirm-facilitator' | 'confirm-remove' | 'move'

interface SeatMenuProps {
  participantName: string
  // The avatar, drawn inside the trigger so the whole face is the tap target.
  children: ReactNode
  onMakeFacilitator?: () => void
  onRemove?: () => void
  moveToGroup?: {
    groups: RoomGroup[]
    groupId: string | null
    onMove: (groupId: string | null) => void
  }
}

const VIEWPORT_MARGIN = 8
const TRIGGER_GAP = 6

// Removing and handing the room over ask for a confirmation: a stray tap during a call must not do either.
export function SeatMenu({
  participantName,
  children,
  onMakeFacilitator,
  onRemove,
  moveToGroup,
}: SeatMenuProps) {
  const copy = useCopy()
  const [step, setStep] = useState<MenuStep>('closed')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLFieldSetElement>(null)
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const open = step !== 'closed'

  const close = useCallback(() => {
    setStep('closed')
    triggerRef.current?.focus()
  }, [])

  // Measured after render so the panel is clamped inside the screen whatever column the seat is in,
  // and again every frame because a seat in the first-person view moves under the open menu.
  useLayoutEffect(() => {
    if (!open) return
    let frame = 0
    function place() {
      frame = requestAnimationFrame(place)
      if (!triggerRef.current || !panelRef.current) return
      const trigger = triggerRef.current.getBoundingClientRect()
      const panel = panelRef.current.getBoundingClientRect()
      const margins = sideMargins(VIEWPORT_MARGIN)
      const maxLeft = window.innerWidth - panel.width - margins.right
      const left = Math.max(
        margins.left,
        Math.min(trigger.left + trigger.width / 2 - panel.width / 2, maxLeft),
      )
      const below = trigger.bottom + TRIGGER_GAP
      const fitsBelow = below + panel.height <= window.innerHeight - VIEWPORT_MARGIN
      const top = fitsBelow ? below : trigger.top - TRIGGER_GAP - panel.height
      setPosition((current) =>
        current.top === top && current.left === left ? current : { top, left },
      )
    }
    place()
    return () => cancelAnimationFrame(frame)
  }, [open, step])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return
      setStep('closed')
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') close()
    }
    function dismiss() {
      setStep('closed')
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', dismiss)
    window.addEventListener('scroll', dismiss, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('scroll', dismiss, true)
    }
  }, [open, close])

  // The person may disconnect while the question is open: fall back to the options instead of a Confirm that does nothing.
  useEffect(() => {
    if (step === 'confirm-facilitator' && !onMakeFacilitator) setStep('options')
    if (step === 'confirm-remove' && !onRemove) setStep('options')
    if (step === 'move' && !moveToGroup) setStep('options')
  }, [step, onMakeFacilitator, onRemove, moveToGroup])

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>('button')?.focus()
  }, [open, step])

  function confirm(action: (() => void) | undefined) {
    action?.()
    setStep('closed')
  }

  const optionClasses =
    'inline-flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left text-[0.8125rem] hover:bg-accent'

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={copy.seat.optionsFor(participantName)}
        title={copy.seat.optionsFor(participantName)}
        aria-expanded={open}
        onClick={() => (open ? close() : setStep('options'))}
        className="group relative block cursor-pointer rounded-full"
      >
        {children}
        <span className="absolute -top-1.5 -left-1.5 grid size-6 place-items-center rounded-full border-2 border-background bg-foreground text-background opacity-0 group-hover:bg-primary group-hover:text-primary-foreground group-hover:opacity-100 group-focus-visible:opacity-100 group-aria-expanded:opacity-100">
          <MoreHorizontal className="size-3.5" aria-hidden="true" />
        </span>
      </button>
      {open &&
        createPortal(
          <fieldset
            ref={panelRef}
            data-seat-menu
            style={{ top: position.top, left: position.left }}
            className="fixed z-50 m-0 w-64 max-w-[calc(100vw-1rem)] rounded-md border border-border bg-surface p-1 text-foreground shadow-small-card"
          >
            <legend className="sr-only">{copy.seat.optionsFor(participantName)}</legend>
            {step === 'options' && (
              <>
                {moveToGroup && (
                  <button type="button" className={optionClasses} onClick={() => setStep('move')}>
                    <Users className="size-4" aria-hidden="true" />
                    {copy.groups.moveToGroup}
                  </button>
                )}
                {onMakeFacilitator && (
                  <button
                    type="button"
                    className={optionClasses}
                    onClick={() => setStep('confirm-facilitator')}
                  >
                    <Crown className="size-4" aria-hidden="true" />
                    {copy.seat.makeFacilitator}
                  </button>
                )}
                {onRemove && (
                  <button
                    type="button"
                    className={`${optionClasses} text-danger`}
                    onClick={() => setStep('confirm-remove')}
                  >
                    <UserX className="size-4" aria-hidden="true" />
                    {copy.seat.remove}
                  </button>
                )}
              </>
            )}
            {step === 'move' && moveToGroup && (
              <GroupChoiceList
                groups={moveToGroup.groups}
                selectedGroupId={moveToGroup.groupId}
                onChoose={(groupId) => confirm(() => moveToGroup.onMove(groupId))}
              />
            )}
            {(step === 'confirm-facilitator' || step === 'confirm-remove') && (
              <div className="p-2">
                <p className="text-[0.8125rem]">
                  {step === 'confirm-facilitator'
                    ? copy.seat.makeFacilitatorQuestion(participantName)
                    : copy.seat.removeQuestion(participantName)}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="primary"
                    className="flex-1"
                    onClick={() =>
                      confirm(step === 'confirm-facilitator' ? onMakeFacilitator : onRemove)
                    }
                  >
                    {copy.seat.confirm}
                  </Button>
                  <Button variant="outline" className="flex-1" onClick={close}>
                    {copy.seat.cancel}
                  </Button>
                </div>
              </div>
            )}
          </fieldset>,
          document.body,
        )}
    </>
  )
}
