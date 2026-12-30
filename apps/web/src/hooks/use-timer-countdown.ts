import type { TimerView } from '@sprintkit/shared'
import { useEffect, useState } from 'react'

export interface TimerCountdown {
  remainingMs: number
  totalMs: number
  ending: boolean
}

const TICK_MS = 250
const ENDING_THRESHOLD_MS = 10_000

// The server/device clock gap is measured once, on arrival, so a wrong device clock still counts down in step.
export function remainingMsOf(timer: TimerView, localNow: number, localAtArrival: number): number {
  const clockOffset = timer.serverNow - localAtArrival
  return Math.max(0, timer.endsAt - (localNow + clockOffset))
}

export function useTimerCountdown(timer: TimerView | null): TimerCountdown | null {
  const [arrivedAt, setArrivedAt] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!timer) return
    const arrival = Date.now()
    setArrivedAt(arrival)
    setNow(arrival)
    const handle = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(handle)
  }, [timer])

  if (!timer) return null
  const remainingMs = remainingMsOf(timer, now, arrivedAt)
  return {
    remainingMs,
    totalMs: timer.durationMs,
    ending: remainingMs > 0 && remainingMs <= ENDING_THRESHOLD_MS,
  }
}
