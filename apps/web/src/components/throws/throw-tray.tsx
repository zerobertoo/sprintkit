import {
  type ErrorCode,
  RETRO_THROW_COOLDOWN_MS,
  RETRO_THROW_KINDS,
  type RetroThrowKind,
  type RetroThrowPayload,
  type RetroThrowPoint,
} from '@sprintkit/shared'
import { VolumeX } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../hooks/use-dismiss-on-outside.ts'
import { moveAim, resolveThrowPath } from '../../lib/throws/aim.ts'
import { throwCooldownRemainingMs } from '../../lib/throws/cooldown.ts'
import {
  type ThrowFailureNotice,
  throwFailureNotice,
  throwFailureTraits,
} from '../../lib/throws/feedback.ts'
import { toBoardPoint } from '../../lib/throws/geometry.ts'
import { StableLabel } from '../ui/stable-label.tsx'
import { ThrowIcon } from './throw-icons.tsx'

interface ThrowTrayProps {
  throwsEnabled: boolean
  muted: boolean
  onToggleMuted: () => void
  onThrow: (input: RetroThrowPayload) => Promise<ErrorCode | 'NETWORK' | null>
}

// The board the points are normalized to is the viewport, because the throw layer covers it.
function viewportPoint(clientX: number, clientY: number): RetroThrowPoint {
  return toBoardPoint(
    { x: clientX, y: clientY },
    { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight },
  )
}

const SWITCH_CLASSES =
  'inline-flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border px-3 text-left text-[0.8125rem]'

export function ThrowTray({ throwsEnabled, muted, onToggleMuted, onThrow }: ThrowTrayProps) {
  const copy = useCopy()
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [armed, setArmed] = useState<RetroThrowKind | null>(null)
  const [named, setNamed] = useState(false)
  const [aim, setAim] = useState<RetroThrowPoint>({ x: 0.5, y: 0.5 })
  const [aimMoved, setAimMoved] = useState(false)
  const [dragStart, setDragStart] = useState<RetroThrowPoint | null>(null)
  const [lastThrowAt, setLastThrowAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [notice, setNotice] = useState<ThrowFailureNotice | null>(null)

  const cooldownMs = throwCooldownRemainingMs(lastThrowAt, now)
  const canThrow = throwsEnabled && cooldownMs === 0

  useEffect(() => {
    if (lastThrowAt === null) return
    const ticker = setInterval(() => setNow(Date.now()), 200)
    const stopTicking = setTimeout(() => clearInterval(ticker), RETRO_THROW_COOLDOWN_MS + 100)
    return () => {
      clearInterval(ticker)
      clearTimeout(stopTicking)
    }
  }, [lastThrowAt])

  function disarm() {
    setArmed(null)
    setDragStart(null)
    setAim({ x: 0.5, y: 0.5 })
    setAimMoved(false)
  }

  useEffect(() => {
    if (throwsEnabled) {
      setNotice(null)
      return
    }
    setArmed(null)
    setDragStart(null)
    setAim({ x: 0.5, y: 0.5 })
    setAimMoved(false)
  }, [throwsEnabled])

  useEffect(() => {
    if (cooldownMs === 0) setNotice(null)
  }, [cooldownMs])

  const close = useCallback(() => setOpen(false), [])
  useDismissOnOutside(open, close, rootRef)

  function startCooldown() {
    const moment = Date.now()
    setLastThrowAt(moment)
    setNow(moment)
  }

  async function sendThrow(kind: RetroThrowKind, start: RetroThrowPoint, end: RetroThrowPoint) {
    const path = resolveThrowPath(kind, start, end)
    disarm()
    if (!path) return
    const failure = await onThrow({ kind, ...path, named })
    if (failure === null) {
      setNotice(null)
      startCooldown()
      return
    }
    const next = throwFailureNotice(failure)
    setNotice(next)
    // The server said to slow down, so the controls pause for a moment instead of inviting another refusal.
    if (throwFailureTraits(failure).startsCooldown) startCooldown()
  }

  // Captured before the focused button sees the key, so Enter throws at the aim instead of toggling the button.
  useEffect(() => {
    if (!armed) return
    const kind = armed
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        disarm()
      } else if (event.key === 'Enter') {
        event.preventDefault()
        event.stopPropagation()
        void sendThrow(kind, aim, aim)
      } else if (event.key.startsWith('Arrow')) {
        event.preventDefault()
        setAim((current) => moveAim(current, event.key))
        setAimMoved(true)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  })

  const noticeTexts: Record<ThrowFailureNotice, string> = {
    tooFast: copy.retro.throwTooFast,
    failed: copy.retro.throwFailed,
  }
  const statusText = notice ? noticeTexts[notice] : null

  // With throws off the button goes away instead of sitting there disabled.
  if (!throwsEnabled) return null

  return (
    <>
      <div
        ref={rootRef}
        className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex flex-col items-end gap-2"
      >
        {open && !armed && (
          <section
            id={panelId}
            aria-label={copy.retro.throwTray}
            className="w-[min(20rem,calc(100vw-2rem))] rounded-md border border-border-strong bg-surface p-3 shadow-small-card"
          >
            <p className="mb-2 font-mono text-xs text-muted-foreground">{copy.retro.throwTray}</p>
            <div className="flex items-center gap-2">
              {RETRO_THROW_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-label={copy.retro.throwNames[kind]}
                  title={copy.retro.throwNames[kind]}
                  disabled={!canThrow}
                  onClick={() => {
                    setArmed(kind)
                    setOpen(false)
                  }}
                  className="inline-flex size-11 cursor-pointer items-center justify-center rounded-md border border-border-strong bg-surface transition-transform hover:bg-accent motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ThrowIcon kind={kind} />
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={named}
                onClick={() => setNamed(!named)}
                className={`${SWITCH_CLASSES} ${
                  named
                    ? 'border-primary bg-accent text-primary'
                    : 'border-border-strong bg-surface text-foreground hover:bg-accent'
                }`}
              >
                <span
                  className={`size-2.5 shrink-0 rounded-full ${named ? 'bg-primary' : 'border border-border-strong'}`}
                  aria-hidden="true"
                />
                {copy.retro.throwWithName}
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={muted}
                onClick={onToggleMuted}
                className={`${SWITCH_CLASSES} ${
                  muted
                    ? 'border-primary bg-accent text-primary'
                    : 'border-border-strong bg-surface text-foreground hover:bg-accent'
                }`}
              >
                <span
                  className={`size-2.5 shrink-0 rounded-full ${muted ? 'bg-primary' : 'border border-border-strong'}`}
                  aria-hidden="true"
                />
                <StableLabel
                  labels={[copy.retro.muteThrows, copy.retro.unmuteThrows]}
                  current={muted ? copy.retro.unmuteThrows : copy.retro.muteThrows}
                />
              </button>
            </div>
            {statusText && (
              <p role="status" className="mt-3 text-[0.8125rem] text-muted-foreground">
                {statusText}
              </p>
            )}
          </section>
        )}

        {!open && !armed && notice && statusText && (
          <p
            role="status"
            className="max-w-[min(20rem,calc(100vw-2rem))] rounded-md border border-border-strong bg-surface px-3 py-2 text-[0.8125rem] shadow-small-card"
          >
            {statusText}
          </p>
        )}

        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          aria-label={copy.retro.throwTray}
          title={copy.retro.throwTray}
          onClick={() => {
            if (armed) disarm()
            else setOpen(!open)
          }}
          className={`relative inline-flex size-12 cursor-pointer items-center justify-center rounded-full border bg-surface shadow-small-card hover:bg-accent ${
            open || armed ? 'border-primary' : 'border-border-strong'
          } ${canThrow ? '' : 'opacity-60'}`}
        >
          <ThrowIcon kind="paper-plane" className="size-6" />
          {muted && (
            <span className="absolute -top-1 -right-1 inline-flex size-5 items-center justify-center rounded-full border border-border-strong bg-surface text-muted-foreground">
              <VolumeX className="size-3" aria-hidden="true" />
            </span>
          )}
        </button>
      </div>

      {armed && (
        <>
          <div
            role="presentation"
            className="fixed inset-0 z-50 cursor-crosshair touch-none"
            onPointerDown={(event) => setDragStart(viewportPoint(event.clientX, event.clientY))}
            onPointerUp={(event) => {
              const end = viewportPoint(event.clientX, event.clientY)
              void sendThrow(armed, dragStart ?? end, end)
            }}
            onPointerCancel={disarm}
          />
          <p
            role="status"
            className="pointer-events-none fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-[60] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-md border border-border-strong bg-surface px-4 py-2 text-center text-[0.8125rem] shadow-small-card"
          >
            {copy.retro.throwAim}. {copy.retro.throwAimKeyboard}
          </p>
          {aimMoved && (
            <span
              aria-hidden="true"
              className="pointer-events-none fixed z-[55] size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary"
              style={{ left: `${aim.x * 100}%`, top: `${aim.y * 100}%` }}
            />
          )}
        </>
      )}
    </>
  )
}
