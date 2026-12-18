import { useEffect, useRef } from 'react'
import { createDust, DUST_COUNT_BY_MOOD, stepDust } from '../../lib/effects/dust.ts'
import { createFrameBudget } from '../../lib/effects/frame-budget.ts'
import type { TableMood } from '../../lib/table-mood.ts'
import { EFFECT_KIND, useEffectsStore } from '../../stores/effects-store.ts'

const MAX_PIXEL_RATIO = 1.5

interface FeltDustProps {
  mood: TableMood
  active: boolean
}

// One canvas behind the seats, inside the rail; it takes no space and never receives the pointer.
export function FeltDust({ mood, active }: FeltDustProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const count = DUST_COUNT_BY_MOOD[mood]

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context || !active || count === 0) return

    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    const color = getComputedStyle(document.documentElement).getPropertyValue('--table-lit').trim()
    const budget = createFrameBudget()
    let motes = createDust(count, Math.random)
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
      if (budget.record(deltaMs)) {
        useEffectsStore.getState().trip(EFFECT_KIND.dust)
        return
      }
      motes = stepDust(motes, deltaMs / 1000)
      context.clearRect(0, 0, width, height)
      context.fillStyle = color
      for (const mote of motes) {
        context.globalAlpha = mote.alpha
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
      cancelAnimationFrame(frame)
      observer.disconnect()
      context.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [active, count])

  if (!active) return null

  return (
    <canvas
      ref={canvasRef}
      role="presentation"
      className="pointer-events-none absolute inset-[14px] z-0 size-[calc(100%-28px)]"
    />
  )
}
