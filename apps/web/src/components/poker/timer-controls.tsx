import { TIMER_PRESET_SECONDS, type TimerView } from '@sprintkit/shared'
import { Timer, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../hooks/use-dismiss-on-outside.ts'
import { useTimerCountdown } from '../../hooks/use-timer-countdown.ts'
import { Button } from '../ui/button.tsx'
import { StableLabel } from '../ui/stable-label.tsx'

export function formatClock(remainingMs: number): string {
  const totalSeconds = Math.ceil(remainingMs / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

interface TimerDisplayProps {
  timer: TimerView
}

// The ticking digits are hidden from screen readers: the notice below speaks only at 10 seconds and at zero.
export function TimerDisplay({ timer, dense = false }: TimerDisplayProps & { dense?: boolean }) {
  const copy = useCopy()
  const countdown = useTimerCountdown(timer)
  const [announcement, setAnnouncement] = useState('')
  const announced = useRef<'ending' | 'done' | null>(null)

  const remainingMs = countdown?.remainingMs ?? timer.durationMs
  const ending = countdown?.ending ?? false
  const done = remainingMs === 0

  useEffect(() => {
    announced.current = null
    setAnnouncement('')
  }, [timer])

  useEffect(() => {
    if (done && announced.current !== 'done') {
      announced.current = 'done'
      setAnnouncement(copy.timer.timeIsUp)
    } else if (ending && announced.current === null) {
      announced.current = 'ending'
      setAnnouncement(copy.timer.tenSecondsLeft)
    }
  }, [ending, done, copy])

  return (
    <div className="flex flex-col items-center gap-1">
      <span
        className={`inline-flex items-center justify-center rounded-sm border py-1 font-mono text-sm ${dense ? 'gap-1 px-2' : 'min-w-[10.5rem] gap-2 px-3'} ${
          ending || done ? 'border-danger text-danger' : 'border-border-strong text-foreground'
        }`}
      >
        <Timer className="size-4" aria-hidden="true" />
        <span aria-hidden="true">{formatClock(remainingMs)}</span>
        {(ending || done) && (
          <span aria-hidden="true" className="text-xs">
            {done ? copy.timer.timeIsUp : copy.timer.endingSoon}
          </span>
        )}
      </span>
      <span className="sr-only" role="status">
        {announcement}
      </span>
    </div>
  )
}

interface TimerPickerProps {
  running: boolean
  disabled?: boolean
  onStart: (seconds: number) => void
  onStop: () => void
  // For a trigger right above the pinned deck, which would cover options opening below.
  opensUpward?: boolean
}

function labelFor(seconds: number, copy: ReturnType<typeof useCopy>): string {
  return seconds < 60 ? copy.timer.seconds(seconds) : copy.timer.minutes(seconds / 60)
}

// A group of toggle buttons rather than a native select: same look and behavior on every system.
// The trigger keeps its size and place whatever the state, and the options float over the page, so nothing around it moves.
export function TimerPicker({
  running,
  disabled = false,
  onStart,
  onStop,
  opensUpward = false,
}: TimerPickerProps) {
  const copy = useCopy()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  useDismissOnOutside(open, () => setOpen(false), containerRef)
  // Otherwise the options would come back by themselves in the next round.
  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  return (
    <div ref={containerRef} className="relative inline-flex">
      <Button
        variant="ghost"
        disabled={disabled}
        aria-expanded={running ? undefined : open}
        aria-label={running ? copy.timer.stop : undefined}
        onClick={running ? onStop : () => setOpen(!open)}
      >
        {running ? (
          <X className="size-4" aria-hidden="true" />
        ) : (
          <Timer className="size-4" aria-hidden="true" />
        )}
        <StableLabel
          labels={[copy.timer.start, copy.timer.stopShort]}
          current={running ? copy.timer.stopShort : copy.timer.start}
          align="start"
        />
      </Button>
      {open && !running && (
        <fieldset
          className={`${opensUpward ? 'bottom-full mb-1' : 'top-full mt-1'} absolute left-0 z-30 m-0 flex w-max max-w-[min(16rem,calc(100vw-2rem))] min-w-0 flex-wrap items-center gap-1 rounded-md border border-border bg-surface p-1 shadow-small-card`}
        >
          <legend className="sr-only">{copy.timer.label}</legend>
          {TIMER_PRESET_SECONDS.map((seconds) => (
            <Button
              key={seconds}
              variant="outline"
              className="min-w-9 px-2 font-mono text-xs pointer-coarse:min-w-11"
              onClick={() => {
                onStart(seconds)
                setOpen(false)
              }}
            >
              {labelFor(seconds, copy)}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="icon"
            aria-label={copy.timer.close}
            title={copy.timer.close}
            onClick={() => setOpen(false)}
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </fieldset>
      )}
    </div>
  )
}
