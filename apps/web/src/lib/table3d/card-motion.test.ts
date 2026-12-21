import { describe, expect, it } from 'vitest'
import { REVEAL_FLIP_SPRING, revealStaggerSeconds } from '../effects/reveal-flip.ts'
import {
  EXTREME_SHAKE,
  extremeShakeOffset,
  initialSeatCardMotion,
  REVEAL_BOUNCE,
  revealBounceScale,
  type SeatCardMotion,
  seatCardMotionOnExtreme,
  seatCardMotionOnPresence,
  seatCardMotionOnReveal,
  seatCardMotionOnSwap,
  seatCardPoseAt,
  springProgress,
  springSettleSeconds,
} from './card-motion.ts'

// Semi-implicit Euler at a tiny step: the reference the closed form must agree with.
function integrateSpring(
  spring: { stiffness: number; damping: number; mass: number },
  seconds: number,
) {
  const step = 1 / 20_000
  let position = 0
  let velocity = 0
  for (let time = 0; time < seconds; time += step) {
    const force = -spring.stiffness * (position - 1) - spring.damping * velocity
    velocity += (force / spring.mass) * step
    position += velocity * step
  }
  return position
}

const ENTER_SPRING = { stiffness: 190, damping: 19, mass: 1 }
const SLOW_SPRING = { stiffness: 100, damping: 40, mass: 1 }

describe('springProgress', () => {
  it('follows the physics of the motion spring, for the reveal flip and the card entrance', () => {
    for (const spring of [REVEAL_FLIP_SPRING, ENTER_SPRING, SLOW_SPRING]) {
      for (const seconds of [0.05, 0.1, 0.2, 0.35, 0.6, 1]) {
        expect(springProgress(spring, seconds)).toBeCloseTo(integrateSpring(spring, seconds), 2)
      }
    }
  })

  it('stays at the start before it begins', () => {
    expect(springProgress(REVEAL_FLIP_SPRING, 0)).toBe(0)
    expect(springProgress(REVEAL_FLIP_SPRING, -1)).toBe(0)
  })

  it('overshoots a little on the reveal flip, then settles', () => {
    let peak = 0
    for (let seconds = 0; seconds < 1; seconds += 0.005) {
      peak = Math.max(peak, springProgress(REVEAL_FLIP_SPRING, seconds))
    }
    expect(peak).toBeGreaterThan(1.05)
    expect(peak).toBeLessThan(1.3)
    const settled = springSettleSeconds(REVEAL_FLIP_SPRING)
    expect(settled).toBeGreaterThan(0.5)
    expect(settled).toBeLessThan(1.5)
    for (let seconds = settled; seconds < settled + 1; seconds += 0.01) {
      expect(Math.abs(springProgress(REVEAL_FLIP_SPRING, seconds) - 1)).toBeLessThan(0.002)
    }
  })

  it('settles without overshoot when the spring is damped past critical', () => {
    for (let seconds = 0; seconds < 2; seconds += 0.01) {
      expect(springProgress(SLOW_SPRING, seconds)).toBeLessThanOrEqual(1)
    }
    expect(
      Math.abs(springProgress(SLOW_SPRING, springSettleSeconds(SLOW_SPRING)) - 1),
    ).toBeLessThan(0.002)
  })
})

describe('revealBounceScale', () => {
  it('swells by 8% and comes back within half a second', () => {
    expect(revealBounceScale(-0.1)).toBe(1)
    expect(revealBounceScale(0)).toBe(1)
    expect(revealBounceScale(REVEAL_BOUNCE.durationSeconds / 2)).toBeCloseTo(1.08)
    expect(revealBounceScale(REVEAL_BOUNCE.durationSeconds)).toBeCloseTo(1)
    expect(revealBounceScale(2)).toBe(1)
  })
})

describe('extremeShakeOffset', () => {
  it('shakes side to side by 3 of the 39 pixels of a seat card, then rests', () => {
    expect(extremeShakeOffset(-0.1)).toBe(0)
    expect(extremeShakeOffset(EXTREME_SHAKE.durationSeconds / 5)).toBeCloseTo(-3 / 39)
    expect(extremeShakeOffset((EXTREME_SHAKE.durationSeconds * 2) / 5)).toBeCloseTo(3 / 39)
    expect(extremeShakeOffset(EXTREME_SHAKE.durationSeconds)).toBeCloseTo(0)
    expect(extremeShakeOffset(5)).toBe(0)
  })
})

describe('seat card motion', () => {
  const faceDown = () => initialSeatCardMotion({ present: true, revealed: false })
  const revealAt = (
    motion: SeatCardMotion,
    nowSeconds: number,
    options: { index?: number; seatCount?: number; calm?: boolean; extreme?: boolean } = {},
  ) =>
    seatCardMotionOnReveal(motion, {
      revealed: true,
      extreme: options.extreme ?? false,
      delaySeconds: revealStaggerSeconds(options.index ?? 0, options.seatCount ?? 1),
      nowSeconds,
      calm: options.calm ?? false,
    })

  it('starts at rest in the state it mounts in, so a reload does not replay the reveal', () => {
    const hidden = seatCardPoseAt(faceDown(), 0)
    expect(hidden.flipRadians).toBe(0)
    expect(hidden.settled).toBe(true)
    expect(hidden.opacity).toBe(1)
    const shown = seatCardPoseAt(initialSeatCardMotion({ present: true, revealed: true }), 0)
    expect(shown.flipRadians).toBeCloseTo(Math.PI)
    expect(shown.settled).toBe(true)
    expect(
      seatCardPoseAt(initialSeatCardMotion({ present: false, revealed: false }), 0).opacity,
    ).toBe(0)
  })

  it('turns the card over on the reveal spring after its seat stagger', () => {
    const index = 4
    const seatCount = 9
    const delay = revealStaggerSeconds(index, seatCount)
    const motion = revealAt(faceDown(), 10, { index, seatCount })
    expect(seatCardPoseAt(motion, 10 + delay - 0.01).flipRadians).toBe(0)
    const midway = seatCardPoseAt(motion, 10 + delay + 0.1)
    expect(midway.flipRadians).toBeCloseTo(Math.PI * springProgress(REVEAL_FLIP_SPRING, 0.1))
    expect(midway.settled).toBe(false)
    const done = seatCardPoseAt(motion, 10 + delay + springSettleSeconds(REVEAL_FLIP_SPRING) + 0.6)
    expect(done.flipRadians).toBeCloseTo(Math.PI, 2)
    expect(done.settled).toBe(true)
  })

  it('lifts the card while it turns so its edge never sinks into the felt', () => {
    const motion = revealAt(faceDown(), 0)
    for (let seconds = 0; seconds < 1.2; seconds += 0.01) {
      const pose = seatCardPoseAt(motion, seconds)
      expect(pose.liftFraction).toBeGreaterThanOrEqual(
        (Math.abs(Math.sin(pose.flipRadians)) / 2) * pose.scale - 1e-9,
      )
    }
  })

  it('bounces the scale once the flip is under way', () => {
    const motion = revealAt(faceDown(), 0)
    const peak = REVEAL_BOUNCE.delaySeconds + REVEAL_BOUNCE.durationSeconds / 2
    expect(seatCardPoseAt(motion, peak).scale).toBeCloseTo(REVEAL_BOUNCE.peakScale)
  })

  it('turns the last card of any table within 0.6 seconds of the first', () => {
    for (const seatCount of [3, 9, 11, 18]) {
      const lastDelay = revealStaggerSeconds(seatCount - 1, seatCount)
      expect(lastDelay).toBeLessThanOrEqual(0.6 + 1e-9)
      const motion = revealAt(faceDown(), 0, { index: seatCount - 1, seatCount })
      expect(seatCardPoseAt(motion, lastDelay).flipRadians).toBe(0)
      expect(seatCardPoseAt(motion, lastDelay + 0.05).flipRadians).toBeGreaterThan(0)
    }
  })

  it('shakes an extreme card after it has turned', () => {
    const motion = revealAt(faceDown(), 0, { extreme: true })
    const start = EXTREME_SHAKE.delaySeconds
    expect(seatCardPoseAt(motion, start - 0.01).shakeFraction).toBe(0)
    expect(
      Math.abs(seatCardPoseAt(motion, start + EXTREME_SHAKE.durationSeconds / 5).shakeFraction),
    ).toBeGreaterThan(0)
    expect(seatCardPoseAt(motion, start + EXTREME_SHAKE.durationSeconds / 5).settled).toBe(false)
    const plain = revealAt(faceDown(), 0)
    expect(seatCardPoseAt(plain, start + EXTREME_SHAKE.durationSeconds / 5).shakeFraction).toBe(0)
  })

  it('shakes a card that becomes extreme after the reveal, at once', () => {
    const revealed = revealAt(faceDown(), 0)
    const motion = seatCardMotionOnExtreme(revealed, { extreme: true, nowSeconds: 5, calm: false })
    expect(
      Math.abs(seatCardPoseAt(motion, 5 + EXTREME_SHAKE.durationSeconds / 5).shakeFraction),
    ).toBeGreaterThan(0)
    expect(seatCardMotionOnExtreme(revealed, { extreme: true, nowSeconds: 5, calm: true })).toEqual(
      revealed,
    )
  })

  it('turns face up at once, with no bounce or shake, in calm mode', () => {
    const motion = revealAt(faceDown(), 3, { index: 5, seatCount: 9, calm: true, extreme: true })
    const pose = seatCardPoseAt(motion, 3)
    expect(pose.flipRadians).toBeCloseTo(Math.PI)
    expect(pose.scale).toBe(1)
    expect(pose.shakeFraction).toBe(0)
    expect(pose.liftFraction).toBe(0)
    expect(pose.settled).toBe(true)
    expect(pose.settled).toBe(true)
  })

  it('turns back face down when the round restarts, from wherever the card is', () => {
    const revealed = revealAt(faceDown(), 0)
    const midway = seatCardPoseAt(revealed, 0.08).flipRadians
    const hidden = seatCardMotionOnReveal(revealed, {
      revealed: false,
      extreme: false,
      delaySeconds: 0,
      nowSeconds: 0.08,
      calm: false,
    })
    expect(seatCardPoseAt(hidden, 0.08).flipRadians).toBeCloseTo(midway)
    expect(seatCardPoseAt(hidden, 3).flipRadians).toBeCloseTo(0, 2)
  })

  it('brings a new card in, and the viewer card from the near side of the table', () => {
    const absent = initialSeatCardMotion({ present: false, revealed: false })
    const other = seatCardMotionOnPresence(absent, {
      present: true,
      fromViewer: false,
      nowSeconds: 0,
      calm: false,
    })
    const own = seatCardMotionOnPresence(absent, {
      present: true,
      fromViewer: true,
      nowSeconds: 0,
      calm: false,
    })
    const start = seatCardPoseAt(other, 0)
    expect(start.opacity).toBe(0)
    expect(start.scale).toBeCloseTo(0.7)
    expect(seatCardPoseAt(own, 0).slideTowardViewer).toBeGreaterThan(start.slideTowardViewer)
    const landed = seatCardPoseAt(own, 3)
    expect(landed.opacity).toBeCloseTo(1)
    expect(landed.scale).toBeCloseTo(1)
    expect(landed.slideTowardViewer).toBeCloseTo(0)
    expect(landed.settled).toBe(true)
  })

  it('sends a card away spinning toward the viewer when it leaves the table', () => {
    const present = initialSeatCardMotion({ present: true, revealed: false })
    const leaving = seatCardMotionOnPresence(present, {
      present: false,
      fromViewer: false,
      nowSeconds: 0,
      calm: false,
    })
    const midway = seatCardPoseAt(leaving, 0.1)
    expect(midway.spinRadians).toBeGreaterThan(0)
    expect(midway.slideTowardViewer).toBeGreaterThan(0)
    const gone = seatCardPoseAt(leaving, 3)
    expect(gone.opacity).toBeCloseTo(0)
    expect(gone.settled).toBe(true)
  })

  it('replaces the viewer card when the vote changes, bringing the new one from the near side', () => {
    const present = initialSeatCardMotion({ present: true, revealed: false })
    const swapped = seatCardMotionOnSwap(present, { nowSeconds: 2, calm: false })
    const start = seatCardPoseAt(swapped, 2)
    expect(start.opacity).toBe(0)
    expect(start.slideTowardViewer).toBeGreaterThan(1)
    expect(seatCardPoseAt(swapped, 5).opacity).toBeCloseTo(1)
    expect(
      seatCardPoseAt(seatCardMotionOnSwap(present, { nowSeconds: 2, calm: true }), 2),
    ).toMatchObject({
      opacity: 1,
      settled: true,
    })
  })

  it('swaps cards at once in calm mode', () => {
    const absent = initialSeatCardMotion({ present: false, revealed: false })
    const calm = seatCardMotionOnPresence(absent, {
      present: true,
      fromViewer: true,
      nowSeconds: 1,
      calm: true,
    })
    const pose = seatCardPoseAt(calm, 1)
    expect(pose.opacity).toBe(1)
    expect(pose.scale).toBe(1)
    expect(pose.slideTowardViewer).toBe(0)
    expect(pose.settled).toBe(true)
  })
})
