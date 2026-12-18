import { useEffect, useRef } from 'react'
import {
  createDust,
  createPuff,
  DUST_COUNT_BY_MOOD,
  type PuffMote,
  resizeDust,
  stepDust,
  stepPuff,
} from '../../lib/effects/dust.ts'
import { createFrameBudget } from '../../lib/effects/frame-budget.ts'
import type { TableMood } from '../../lib/table-mood.ts'
import { EFFECT_KIND, useEffectsStore } from '../../stores/effects-store.ts'

const MAX_PIXEL_RATIO = 1.5
// Joining a room is busy (hydration, seat entrances); the budget only starts judging after this many frames.
const WARM_UP_FRAMES = 30
// A gap this long is a hidden tab or throttling, not a slow frame.
const PAUSE_GAP_MS = 100
const COLOR_REFRESH_FRAMES = 120
const PUFF_COUNT = 18

interface FeltDustProps {
  mood: TableMood
  active: boolean
}

export function FeltDust({ mood, active }: FeltDustProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const countRef = useRef(DUST_COUNT_BY_MOOD[mood])
  countRef.current = DUST_COUNT_BY_MOOD[mood]

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context || !active) return

    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    const readColor = () =>
      getComputedStyle(document.documentElement).getPropertyValue('--table-lit').trim()
    let color = readColor()
    let frames = 0
    const budget = createFrameBudget()
    let motes = createDust(countRef.current, Math.random)
    let puff: PuffMote[] = []
    const unsubscribe = useEffectsStore.subscribe((state, previous) => {
      if (state.puffCount > previous.puffCount)
        puff = [...puff, ...createPuff(PUFF_COUNT, Math.random)]
    })
    let width = 0
    let height = 0
    let last = performance.now()
    let frame = 0

    function resize() {
      if (!canvas) return
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context?.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    function draw(now: number) {
      if (!context) return
      const deltaMs = now - last
      last = now
      frames += 1
      if (frames > WARM_UP_FRAMES && deltaMs < PAUSE_GAP_MS && budget.record(deltaMs)) {
        useEffectsStore.getState().trip(EFFECT_KIND.dust)
        return
      }
      if (frames % COLOR_REFRESH_FRAMES === 0) color = readColor()
      if (motes.length !== countRef.current)
        motes = resizeDust(motes, countRef.current, Math.random)
      motes = stepDust(motes, deltaMs / 1000)
      context.clearRect(0, 0, width, height)
      context.fillStyle = color
      for (const mote of motes) {
        context.globalAlpha = mote.alpha
        context.beginPath()
        context.arc(mote.x * width, mote.y * height, mote.size, 0, Math.PI * 2)
        context.fill()
      }
      puff = stepPuff(puff, deltaMs / 1000)
      for (const mote of puff) {
        context.globalAlpha = mote.alpha * mote.life
        context.beginPath()
        context.arc(mote.x * width, mote.y * height, mote.size, 0, Math.PI * 2)
        context.fill()
      }
      frame = requestAnimationFrame(draw)
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    frame = requestAnimationFrame(draw)
    return () => {
      unsubscribe()
      cancelAnimationFrame(frame)
      observer.disconnect()
      context.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [active])

  if (!active) return null

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-[14px] z-0">
      <canvas ref={canvasRef} className="size-full" />
    </div>
  )
}
