import {
  ERROR_CODE,
  type ErrorCode,
  REACTION_KINDS,
  type ReactionKind,
  SIGNAL_KINDS,
  type SignalKind,
  THROW_KINDS,
  type ThrowKind,
} from '@sprintkit/shared'
import { Hand, MessageCircleQuestion, SmilePlus, Timer } from 'lucide-react'
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useCopy } from '../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../hooks/use-dismiss-on-outside.ts'
import { useThrowPlayback } from '../../hooks/use-throw-playback.ts'
import { sideMargins } from '../../lib/side-margins.ts'
import { isPickedKind } from '../../lib/throws/aiming.ts'
import { useAimingStore } from '../../stores/aiming-store.ts'
import { StickerIcon } from '../retro/sticker-icons.tsx'
import { ThrowIcon } from '../throws/throw-icons.tsx'

const SIGNAL_ICONS = { hand: Hand, context: MessageCircleQuestion, time: Timer } as const
const NOTICE_MS = 2500

interface ReactionPopoverProps {
  reactionsEnabled: boolean
  throwsEnabled: boolean
  signal: SignalKind | null
  isFacilitator: boolean
  onReact: (kind: ReactionKind) => Promise<ErrorCode | 'NETWORK' | null>
  onSignal: (signal: SignalKind | null) => void
  onToggleReactions: (enabled: boolean) => void
  onToggleThrows: (enabled: boolean) => void
  /** For a trigger whose own reaction bubble the panel would cover. */
  closeOnReact?: boolean
}

function SwitchRow({
  label,
  checked,
  onToggle,
  className = '',
}: {
  label: string
  checked: boolean
  onToggle: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 text-[0.8125rem] hover:bg-accent ${className}`}
    >
      {label}
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-primary' : 'bg-border'
        }`}
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full bg-background transition-[left] ${
            checked ? 'left-[1.125rem]' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  )
}

export function ReactionPopover({
  reactionsEnabled,
  throwsEnabled,
  signal,
  isFacilitator,
  onReact,
  onSignal,
  onToggleReactions,
  onToggleThrows,
  closeOnReact = false,
}: ReactionPopoverProps) {
  const copy = useCopy()
  const aiming = useAimingStore((state) => state.aiming)
  const dispatch = useAimingStore((state) => state.dispatch)
  const { muted: throwsMuted, toggleMuted: toggleThrowsMuted } = useThrowPlayback()
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const openingRef = useRef(0)

  // The deck strip scrolls and sits in its own stacking context, so the panel lives in the body, fixed above the trigger.
  const [anchor, setAnchor] = useState({ bottom: 0, right: 0, maxHeight: 0 })

  const measureAnchor = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect()
    if (!rect) return
    const bottom = window.innerHeight - rect.top + 8
    // A trigger near the left edge must not push the panel off screen.
    const margins = sideMargins(8)
    const room = window.innerWidth - (panelRef.current?.offsetWidth ?? 0) - margins.left
    const right = Math.max(margins.right, Math.min(window.innerWidth - rect.right, room))
    const maxHeight = rect.top - 16
    setAnchor((current) =>
      current.bottom === bottom && current.right === right && current.maxHeight === maxHeight
        ? current
        : { bottom, right, maxHeight },
    )
  }, [])

  function toggle() {
    openingRef.current += 1
    measureAnchor()
    setOpen((current) => !current)
  }

  // The trigger moves when the deck collapses on reveal, or when the window resizes or the phone keyboard opens.
  useEffect(() => {
    if (!open) return
    let frame = requestAnimationFrame(function follow() {
      measureAnchor()
      frame = requestAnimationFrame(follow)
    })
    return () => cancelAnimationFrame(frame)
  }, [open, measureAnchor])

  const close = useCallback(() => {
    setOpen(false)
    if (panelRef.current?.contains(document.activeElement)) {
      triggerRef.current?.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
  }, [open])

  // The panel sits at the end of the body, so Tab would wander off the page; at its edges Tab goes back to the trigger instead.
  function keepTabInside(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return
    const controls = panelRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled)')
    if (!controls?.length) return
    const edge = event.shiftKey ? controls[0] : controls[controls.length - 1]
    if (document.activeElement !== edge) return
    event.preventDefault()
    setOpen(false)
    triggerRef.current?.focus({ preventScroll: true })
  }

  const insideRefs = useMemo(() => [containerRef, panelRef], [])
  useDismissOnOutside(open, close, insideRefs)

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function react(kind: ReactionKind) {
    const opening = openingRef.current
    const error = await onReact(kind)
    if (error === ERROR_CODE.rateLimited) setNotice(copy.reactions.tooFast)
    else if (error) setNotice(copy.reactions.failed)
    // A late reply must not close a panel the user has reopened.
    else if (closeOnReact && opening === openingRef.current) close()
  }

  function pickThrow(kind: ThrowKind) {
    dispatch({ type: 'pick', kind })
    setOpen(false)
    // The overlays only exist after the next render; focus the first one so the keyboard can carry on.
    // preventScroll: a pointer user aiming on a tall page must not see it jump.
    requestAnimationFrame(() =>
      [...document.querySelectorAll<HTMLElement>('[data-aim-target]:not(:disabled)')]
        // The first-person table hides its felt target while it is out of view.
        .find((target) => target.checkVisibility())
        ?.focus({ preventScroll: true }),
    )
  }

  const optionClass =
    'flex min-h-11 min-w-11 cursor-pointer items-center rounded-md hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50'

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        data-throw-return-focus=""
        aria-label={copy.reactions.open}
        title={copy.reactions.open}
        onClick={toggle}
        className="grid size-11 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <SmilePlus className="size-5" aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={copy.reactions.open}
            onKeyDown={keepTabInside}
            style={anchor}
            className="fixed z-50 w-64 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border border-border bg-surface p-3 shadow-card"
          >
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              {copy.reactions.reactionsTitle}
            </p>
            <div className="flex justify-between">
              {REACTION_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  disabled={!reactionsEnabled}
                  aria-label={copy.reactions.names[kind]}
                  title={
                    reactionsEnabled ? copy.reactions.names[kind] : copy.reactions.switchedOffReason
                  }
                  onClick={() => react(kind)}
                  className={`${optionClass} justify-center`}
                >
                  <StickerIcon kind={kind} className="size-6" />
                </button>
              ))}
            </div>
            {!reactionsEnabled && (
              <p className="mt-1 text-xs text-muted-foreground">
                {copy.reactions.switchedOffReason}
              </p>
            )}
            <p className="mt-2 mb-1 text-xs font-medium text-muted-foreground">
              {copy.reactions.signalsTitle}
            </p>
            <div className="flex flex-col">
              {SIGNAL_KINDS.map((kind) => {
                const Icon = SIGNAL_ICONS[kind]
                const active = signal === kind
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSignal(active ? null : kind)}
                    className={`${optionClass} justify-start gap-2 px-2 text-[0.8125rem] ${
                      active ? 'bg-accent font-medium text-primary' : ''
                    }`}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {copy.signals.names[kind]}
                  </button>
                )
              })}
            </div>
            <p className="mt-2 mb-1 text-xs font-medium text-muted-foreground">
              {copy.throws.title}
            </p>
            <div className="flex justify-between">
              {THROW_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  disabled={!throwsEnabled}
                  aria-pressed={isPickedKind(aiming, kind)}
                  aria-label={copy.throws.names[kind]}
                  title={throwsEnabled ? copy.throws.names[kind] : copy.throws.switchedOffReason}
                  onClick={() => pickThrow(kind)}
                  className={`${optionClass} justify-center`}
                >
                  <ThrowIcon kind={kind} className="size-6" />
                </button>
              ))}
            </div>
            {!throwsEnabled && (
              <p className="mt-1 text-xs text-muted-foreground">{copy.throws.switchedOffReason}</p>
            )}
            {throwsEnabled && (
              <SwitchRow
                className="mt-1"
                label={copy.throws.showIncoming}
                checked={!throwsMuted}
                onToggle={toggleThrowsMuted}
              />
            )}
            {isFacilitator && (
              <div className="mt-2 border-t border-border">
                <SwitchRow
                  label={copy.reactions.switchLabel}
                  checked={reactionsEnabled}
                  onToggle={() => onToggleReactions(!reactionsEnabled)}
                />
                <SwitchRow
                  label={copy.throws.switchLabel}
                  checked={throwsEnabled}
                  onToggle={() => onToggleThrows(!throwsEnabled)}
                />
              </div>
            )}
            <p role="status" className="mt-1 min-h-4 text-xs text-muted-foreground">
              {notice}
            </p>
          </div>,
          document.body,
        )}
    </div>
  )
}
