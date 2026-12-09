import { TIMER_PRESET_SECONDS, type TimerView } from '@sprintkit/shared'
import { Plus, Square, Timer, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../hooks/use-dismiss-on-outside.ts'
import { useTimerCountdown } from '../../hooks/use-timer-countdown.ts'
import { loadTimerMuted, saveTimerMuted } from '../../lib/timer-sound.ts'
import { formatClock } from '../poker/timer-controls.tsx'
import { Button } from '../ui/button.tsx'

const EXTEND_SECONDS = 60
const RING_RADIUS = 9
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

function TimerReadout({ timer }: { timer: TimerView }) {
  const copy = useCopy()
  const countdown = useTimerCountdown(timer)
  const remainingMs = countdown?.remainingMs ?? timer.durationMs
  const ending = countdown?.ending ?? false
  const done = remainingMs === 0
  const progress = timer.durationMs > 0 ? remainingMs / timer.durationMs : 0
  const tone = ending || done ? 'text-danger' : 'text-primary'

  return (
    <span className={`inline-flex items-center gap-2 font-mono text-[0.8125rem] ${tone}`}>
      <svg viewBox="0 0 24 24" className="size-5 -rotate-90" aria-hidden="true">
        <circle
          cx="12"
          cy="12"
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.2"
          strokeWidth="3"
        />
        <circle
          cx="12"
          cy="12"
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * (1 - progress)}
          style={{ transition: 'stroke-dashoffset 250ms linear' }}
        />
      </svg>
      <span aria-hidden="true" className="min-w-[4ch] text-left tabular-nums">
        {formatClock(remainingMs)}
      </span>
      <span role="status" className="sr-only">
        {done ? copy.timer.timeIsUp : ending ? copy.timer.tenSecondsLeft : copy.timer.label}
      </span>
    </span>
  )
}

function TimerMuteButton() {
  const copy = useCopy()
  const [muted, setMuted] = useState(() => loadTimerMuted(window.localStorage))

  function toggleMuted() {
    setMuted(!muted)
    saveTimerMuted(window.localStorage, !muted)
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={muted}
      aria-label={muted ? copy.timer.unmute : copy.timer.mute}
      title={muted ? copy.timer.unmute : copy.timer.mute}
      onClick={toggleMuted}
    >
      {muted ? (
        <VolumeX className="size-4" aria-hidden="true" />
      ) : (
        <Volume2 className="size-4" aria-hidden="true" />
      )}
    </Button>
  )
}

function presetLabel(seconds: number, copy: ReturnType<typeof useCopy>): string {
  return seconds < 60 ? copy.timer.seconds(seconds) : copy.timer.minutes(seconds / 60)
}

interface RetroTimerControlProps {
  timer: TimerView | null
  onStart: (seconds: number) => void
  onExtend: (seconds: number) => void
  onStop: () => void
}

/**
 * The facilitator's timer lives in one fixed-size button: idle it offers the presets, running it shows the
 * countdown and offers the actions. Nothing around it moves when the timer starts or ends.
 */
export function RetroTimerControl({ timer, onStart, onExtend, onStop }: RetroTimerControlProps) {
  const copy = useCopy()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  useDismissOnOutside(open, close, rootRef)

  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <Button
        variant="outline"
        className="min-w-36"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {timer ? (
          <TimerReadout timer={timer} />
        ) : (
          <>
            <Timer className="size-4" aria-hidden="true" />
            {copy.timer.start}
          </>
        )}
      </Button>
      {open && (
        <fieldset className="absolute top-full left-0 z-30 m-0 mt-1 flex w-max max-w-[min(18rem,calc(100vw-2rem))] min-w-0 flex-wrap items-center gap-1 rounded-md border border-border bg-surface p-1 shadow-small-card">
          <legend className="sr-only">{copy.timer.label}</legend>
          {timer ? (
            <>
              <Button variant="outline" onClick={() => onExtend(EXTEND_SECONDS)}>
                <Plus className="size-4" aria-hidden="true" />
                {copy.timer.addMinute}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  onStop()
                  setOpen(false)
                }}
              >
                <Square className="size-4" aria-hidden="true" />
                {copy.timer.stop}
              </Button>
              <TimerMuteButton />
            </>
          ) : (
            TIMER_PRESET_SECONDS.map((seconds) => (
              <Button
                key={seconds}
                variant="outline"
                className="min-w-11 px-2 font-mono text-xs"
                onClick={() => {
                  onStart(seconds)
                  setOpen(false)
                }}
              >
                {presetLabel(seconds, copy)}
              </Button>
            ))
          )}
        </fieldset>
      )}
    </div>
  )
}

/** What everyone else sees: the countdown and their own sound switch, in the same toolbar row. */
export function RetroTimerGuest({ timer }: { timer: TimerView }) {
  return (
    <div className="flex items-center gap-1">
      <span className="inline-flex min-h-11 min-w-36 items-center justify-center rounded-md border border-border-strong bg-surface px-4">
        <TimerReadout timer={timer} />
      </span>
      <TimerMuteButton />
    </div>
  )
}
