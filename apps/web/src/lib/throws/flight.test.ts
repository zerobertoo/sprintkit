import { describe, expect, it } from 'vitest'
import { resolveThrowPath } from './aim.ts'
import {
  buildFlightFrames,
  FLIGHT_FRAME_COUNT,
  type FlightFrame,
  isFlightMirrored,
  MIN_THROW_DISTANCE_RATIO,
  pickSeatOrigin,
  pickTableLanding,
} from './flight.ts'

const VIEWPORT = { width: 1280, height: 800 }
const DIAGONAL = Math.hypot(VIEWPORT.width, VIEWPORT.height)

function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function speeds(frames: FlightFrame[]): number[] {
  const result: number[] = []
  for (let index = 1; index < frames.length; index += 1) {
    const before = frames[index - 1]
    const after = frames[index]
    if (!before || !after) continue
    result.push(Math.hypot(after.x - before.x, after.y - before.y) / (after.offset - before.offset))
  }
  return result
}

describe('buildFlightFrames for the paper plane', () => {
  const frames = buildFlightFrames('paper-plane', { x: 0, y: 240 }, { x: 1280, y: 240 }, VIEWPORT)

  it('runs from 0 to 1 with strictly increasing offsets', () => {
    expect(frames).toHaveLength(FLIGHT_FRAME_COUNT)
    expect(frames[0]?.offset).toBe(0)
    expect(frames.at(-1)?.offset).toBe(1)
    for (let index = 1; index < frames.length; index += 1) {
      expect(frames[index]?.offset ?? 0).toBeGreaterThan(frames[index - 1]?.offset ?? 1)
    }
  })

  it('starts at the origin and lands exactly on the target', () => {
    expect(frames[0]?.x).toBeCloseTo(0)
    expect(frames[0]?.y).toBeCloseTo(240)
    expect(frames.at(-1)?.x).toBeCloseTo(1280)
    expect(frames.at(-1)?.y).toBeCloseTo(240)
  })

  it('swerves above the straight line on the way in', () => {
    expect(Math.min(...frames.map(({ y }) => y))).toBeLessThan(240 - 20)
  })

  it('turns its nose in small steps with no corners', () => {
    for (let index = 1; index < frames.length; index += 1) {
      const step = Math.abs((frames[index]?.rotate ?? 0) - (frames[index - 1]?.rotate ?? 0))
      expect(step).toBeLessThan(20)
    }
  })

  it('keeps its nose steady on a short flight', () => {
    const short = buildFlightFrames('paper-plane', { x: 0, y: 240 }, { x: 100, y: 240 }, VIEWPORT)
    for (let index = 1; index < short.length; index += 1) {
      const step = Math.abs((short[index]?.rotate ?? 0) - (short[index - 1]?.rotate ?? 0))
      expect(step).toBeLessThan(20)
    }
  })

  it('disappears on arrival', () => {
    expect(frames.at(-1)?.opacity).toBe(0)
  })

  it('never stalls: no step moves slower than half of the median speed', () => {
    const all = speeds(frames)
    const median = [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)] ?? 0
    expect(Math.min(...all)).toBeGreaterThan(median * 0.5)
  })

  it('stays upright when it flies to the left, mirrored instead of turned over', () => {
    const from = { x: 1280, y: 400 }
    const to = { x: 0, y: 400 }
    expect(isFlightMirrored('paper-plane', from, to)).toBe(true)
    for (const { rotate } of buildFlightFrames('paper-plane', from, to, VIEWPORT)) {
      expect(Math.abs(rotate)).toBeLessThan(90)
    }
  })

  it('is not mirrored flying to the right, and lobs never are', () => {
    expect(isFlightMirrored('paper-plane', { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(false)
    expect(isFlightMirrored('tomato', { x: 10, y: 0 }, { x: 0, y: 0 })).toBe(false)
  })
})

describe('buildFlightFrames for a lob', () => {
  const from = { x: 640, y: 800 }
  const to = { x: 640, y: 320 }

  it('starts at the origin and lands exactly on the target', () => {
    const frames = buildFlightFrames('paper-ball', from, to, VIEWPORT)
    expect(frames).toHaveLength(FLIGHT_FRAME_COUNT)
    expect(frames[0]?.x).toBeCloseTo(640)
    expect(frames[0]?.y).toBeCloseTo(800)
    expect(frames.at(-1)?.x).toBeCloseTo(640)
    expect(frames.at(-1)?.y).toBeCloseTo(320)
  })

  it('rises above the straight line between the two points', () => {
    const frames = buildFlightFrames('paper-ball', from, to, VIEWPORT)
    const middle = frames[Math.floor(frames.length / 2)]
    expect(middle?.y ?? 1000).toBeLessThan((800 + 320) / 2)
  })

  it('flattens and grows a tomato as it splats, and fades it out at the end', () => {
    const last = buildFlightFrames('tomato', from, to, VIEWPORT).at(-1)
    expect(last?.scaleY).toBeCloseTo(0.55)
    expect(last?.scale).toBeCloseTo(1.9)
    expect(last?.opacity).toBe(0)
    expect(last?.rotate).toBeCloseTo(540)
  })

  it('keeps a paper ball round and fades it out at the end', () => {
    const last = buildFlightFrames('paper-ball', from, to, VIEWPORT).at(-1)
    expect(last?.scaleY).toBe(1)
    expect(last?.scale).toBeCloseTo(1.1)
    expect(last?.opacity).toBe(0)
  })

  it('spins in one direction only, never backwards', () => {
    const frames = buildFlightFrames('tomato', from, to, VIEWPORT)
    for (let index = 1; index < frames.length; index += 1) {
      expect(frames[index]?.rotate ?? 0).toBeGreaterThanOrEqual(frames[index - 1]?.rotate ?? 1)
    }
  })
})

describe('pickSeatOrigin', () => {
  it('always starts on a screen edge, far from the target and from the thrower', () => {
    const random = seededRandom(7)
    for (let draw = 0; draw < 200; draw += 1) {
      const target = { x: random() * VIEWPORT.width, y: random() * VIEWPORT.height }
      const origin = pickSeatOrigin(target, VIEWPORT, random)
      const onEdge =
        origin.x === 0 ||
        origin.x === VIEWPORT.width ||
        origin.y === 0 ||
        origin.y === VIEWPORT.height
      expect(onEdge).toBe(true)
      expect(Math.hypot(origin.x - target.x, origin.y - target.y)).toBeGreaterThanOrEqual(
        DIAGONAL * MIN_THROW_DISTANCE_RATIO,
      )
    }
  })

  it('comes from the side farthest from the target', () => {
    const origin = pickSeatOrigin({ x: 1200, y: 400 }, VIEWPORT, () => 0.5)
    expect(origin.x).toBe(0)
  })
})

describe('pickTableLanding', () => {
  const box = { left: 100, top: 50, width: 800, height: 400 }

  it('stays inside the box, inset by 12% on each side', () => {
    for (const value of [0, 0.5, 0.999]) {
      const landing = pickTableLanding(box, () => value)
      expect(landing.x).toBeGreaterThanOrEqual(100 + 800 * 0.12 - 1e-9)
      expect(landing.x).toBeLessThanOrEqual(100 + 800 * 0.88 + 1e-9)
      expect(landing.y).toBeGreaterThanOrEqual(50 + 400 * 0.12 - 1e-9)
      expect(landing.y).toBeLessThanOrEqual(50 + 400 * 0.88 + 1e-9)
    }
  })
})

describe('a tap with the paper plane', () => {
  it('flies in diagonally, not flat across the screen', () => {
    const path = resolveThrowPath('paper-plane', { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 })
    expect(path).not.toBeNull()
    expect(path?.from.y).not.toBeCloseTo(path?.to.y ?? 0)
  })

  it('stays inside the screen even when aimed near the top', () => {
    const path = resolveThrowPath('paper-plane', { x: 0.5, y: 0.05 }, { x: 0.5, y: 0.05 })
    expect(path?.from.y ?? -1).toBeGreaterThanOrEqual(0)
    expect(path?.from.y ?? 2).toBeLessThanOrEqual(1)
  })
})
