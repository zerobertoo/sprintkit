import { REVEAL_FLIP_SPRING } from '../effects/reveal-flip.ts'

export interface SpringConfig {
  stiffness: number
  damping: number
  mass: number
}

// The 2D seat card's own spring for arriving and leaving.
const PRESENCE_SPRING: SpringConfig = { stiffness: 190, damping: 19, mass: 1 }
const SETTLE_TOLERANCE = 0.001

export const REVEAL_BOUNCE = { delaySeconds: 0.15, durationSeconds: 0.5, peakScale: 1.08 } as const

// The 2D shake moves the 39px seat card by these pixels; the 3D card shakes by the same share of its width.
const SHAKE_KEYFRAME_PIXELS = [0, -3, 3, -3, 3, 0] as const
const SEAT_CARD_PIXEL_WIDTH = 39
export const EXTREME_SHAKE = {
  delaySeconds: 0.55,
  durationSeconds: 0.45,
  amplitude: 3 / SEAT_CARD_PIXEL_WIDTH,
} as const

// Where a card comes from or goes to, in card depths toward the viewer, and how it looks there.
const ENTRANCE = { scale: 0.7, slide: 0.15, viewerSlide: 2 } as const
const EXIT = { scale: 0.5, slide: 1.3, spinRadians: (35 * Math.PI) / 180 } as const

function springShape(spring: SpringConfig) {
  const naturalFrequency = Math.sqrt(spring.stiffness / spring.mass)
  const dampingRatio = spring.damping / (2 * Math.sqrt(spring.stiffness * spring.mass))
  return { naturalFrequency, dampingRatio }
}

/**
 * Where a spring released at rest from 0 toward 1 is after some time, in closed form, so a frame can
 * ask for any instant without stepping a simulation.
 * @param elapsedSeconds time since release; 0 or less gives 0
 */
export function springProgress(spring: SpringConfig, elapsedSeconds: number): number {
  if (elapsedSeconds <= 0) return 0
  const { naturalFrequency, dampingRatio } = springShape(spring)
  const time = elapsedSeconds
  if (dampingRatio < 1) {
    const dampedFrequency = naturalFrequency * Math.sqrt(1 - dampingRatio * dampingRatio)
    const decay = dampingRatio * naturalFrequency
    return (
      1 -
      Math.exp(-decay * time) *
        (Math.cos(dampedFrequency * time) +
          (decay / dampedFrequency) * Math.sin(dampedFrequency * time))
    )
  }
  if (dampingRatio === 1) {
    return 1 - Math.exp(-naturalFrequency * time) * (1 + naturalFrequency * time)
  }
  const root = Math.sqrt(dampingRatio * dampingRatio - 1)
  const fast = -naturalFrequency * (dampingRatio + root)
  const slow = -naturalFrequency * (dampingRatio - root)
  return 1 - (fast * Math.exp(slow * time) - slow * Math.exp(fast * time)) / (fast - slow)
}

/** How long the spring takes to stay within a thousandth of its target. */
export function springSettleSeconds(spring: SpringConfig): number {
  const { naturalFrequency, dampingRatio } = springShape(spring)
  if (dampingRatio < 1) {
    // The oscillation stays under its decaying envelope, so the envelope gives a safe bound.
    const decay = dampingRatio * naturalFrequency
    const dampedFrequency = naturalFrequency * Math.sqrt(1 - dampingRatio * dampingRatio)
    const envelope = Math.hypot(1, decay / dampedFrequency)
    return Math.log(envelope / SETTLE_TOLERANCE) / decay
  }
  let seconds = 0
  while (1 - springProgress(spring, seconds) >= SETTLE_TOLERANCE) seconds += 1 / 240
  return seconds
}

export function revealBounceScale(elapsedSeconds: number): number {
  if (elapsedSeconds <= 0 || elapsedSeconds >= REVEAL_BOUNCE.durationSeconds) return 1
  return (
    1 +
    (REVEAL_BOUNCE.peakScale - 1) *
      Math.sin((Math.PI * elapsedSeconds) / REVEAL_BOUNCE.durationSeconds)
  )
}

/** The sideways shake of an extreme card, as a share of the card width. */
export function extremeShakeOffset(elapsedSeconds: number): number {
  if (elapsedSeconds <= 0 || elapsedSeconds >= EXTREME_SHAKE.durationSeconds) return 0
  const segments = SHAKE_KEYFRAME_PIXELS.length - 1
  const position = (elapsedSeconds / EXTREME_SHAKE.durationSeconds) * segments
  const segment = Math.floor(position)
  const from = SHAKE_KEYFRAME_PIXELS[segment] ?? 0
  const to = SHAKE_KEYFRAME_PIXELS[segment + 1] ?? 0
  return ((from + (to - from) * (position - segment)) / 3) * EXTREME_SHAKE.amplitude
}

interface CardTween {
  from: number
  to: number
  startSeconds: number
  spring: SpringConfig
  instant: boolean
}

function restingTween(value: number, spring: SpringConfig): CardTween {
  return { from: value, to: value, startSeconds: 0, spring, instant: true }
}

function tweenValueAt(tween: CardTween, nowSeconds: number): number {
  if (tween.instant) return tween.to
  return (
    tween.from +
    (tween.to - tween.from) * springProgress(tween.spring, nowSeconds - tween.startSeconds)
  )
}

function tweenSettledAt(tween: CardTween, nowSeconds: number): boolean {
  return tween.instant || nowSeconds - tween.startSeconds >= springSettleSeconds(tween.spring)
}

// Starts from wherever the value is now, so an interrupted turn carries on without a jump.
function retarget(
  tween: CardTween,
  to: number,
  {
    nowSeconds,
    delaySeconds = 0,
    calm,
  }: { nowSeconds: number; delaySeconds?: number; calm: boolean },
): CardTween {
  if (calm) return restingTween(to, tween.spring)
  return {
    from: tweenValueAt(tween, nowSeconds),
    to,
    startSeconds: nowSeconds + delaySeconds,
    spring: tween.spring,
    instant: false,
  }
}

export interface SeatCardMotion {
  // 0 face down, 1 face up.
  flip: CardTween
  // 0 off the table, 1 on it.
  presence: CardTween
  fromViewer: boolean
  bounceAtSeconds: number | null
  shakeAtSeconds: number | null
}

export interface SeatCardPose {
  flipRadians: number
  // How high the card's centre rises, as a share of the card width (half a width keeps its edge up).
  liftFraction: number
  scale: number
  opacity: number
  shakeFraction: number
  // Toward the viewer, in card depths.
  slideTowardViewer: number
  spinRadians: number
  settled: boolean
}

export function initialSeatCardMotion({
  present,
  revealed,
}: {
  present: boolean
  revealed: boolean
}): SeatCardMotion {
  return {
    flip: restingTween(revealed ? 1 : 0, REVEAL_FLIP_SPRING),
    presence: restingTween(present ? 1 : 0, PRESENCE_SPRING),
    fromViewer: false,
    bounceAtSeconds: null,
    shakeAtSeconds: null,
  }
}

export function seatCardMotionOnReveal(
  motion: SeatCardMotion,
  options: {
    revealed: boolean
    extreme: boolean
    delaySeconds: number
    nowSeconds: number
    calm: boolean
  },
): SeatCardMotion {
  const { revealed, extreme, delaySeconds, nowSeconds, calm } = options
  const animated = revealed && !calm
  return {
    ...motion,
    flip: retarget(motion.flip, revealed ? 1 : 0, {
      nowSeconds,
      delaySeconds: revealed ? delaySeconds : 0,
      calm,
    }),
    bounceAtSeconds: animated ? nowSeconds + delaySeconds + REVEAL_BOUNCE.delaySeconds : null,
    shakeAtSeconds:
      animated && extreme ? nowSeconds + delaySeconds + EXTREME_SHAKE.delaySeconds : null,
  }
}

/** A card that turns extreme while it already lies face up (a late vote changed the spread). */
export function seatCardMotionOnExtreme(
  motion: SeatCardMotion,
  { extreme, nowSeconds, calm }: { extreme: boolean; nowSeconds: number; calm: boolean },
): SeatCardMotion {
  if (!extreme || calm) return motion
  return { ...motion, shakeAtSeconds: nowSeconds }
}

export function seatCardMotionOnPresence(
  motion: SeatCardMotion,
  options: { present: boolean; fromViewer: boolean; nowSeconds: number; calm: boolean },
): SeatCardMotion {
  const { present, fromViewer, nowSeconds, calm } = options
  return {
    ...motion,
    presence: retarget(motion.presence, present ? 1 : 0, { nowSeconds, calm }),
    fromViewer,
  }
}

/** The viewer swapped one card for another: the old one is gone and the new one comes in. */
export function seatCardMotionOnSwap(
  motion: SeatCardMotion,
  { nowSeconds, calm }: { nowSeconds: number; calm: boolean },
): SeatCardMotion {
  return seatCardMotionOnPresence(
    { ...motion, presence: restingTween(0, PRESENCE_SPRING) },
    { present: true, fromViewer: true, nowSeconds, calm },
  )
}

function windowOpen(startSeconds: number | null, durationSeconds: number, nowSeconds: number) {
  return startSeconds !== null && nowSeconds < startSeconds + durationSeconds
}

export function seatCardPoseAt(motion: SeatCardMotion, nowSeconds: number): SeatCardPose {
  const flip = tweenValueAt(motion.flip, nowSeconds)
  const presence = tweenValueAt(motion.presence, nowSeconds)
  const entering = motion.presence.to === 1
  const visibleShare = Math.min(1, Math.max(0, presence))
  const away = 1 - presence
  const entranceSlide = motion.fromViewer ? ENTRANCE.viewerSlide : ENTRANCE.slide
  const bounce =
    motion.bounceAtSeconds === null ? 1 : revealBounceScale(nowSeconds - motion.bounceAtSeconds)
  const presenceScale = entering
    ? ENTRANCE.scale + (1 - ENTRANCE.scale) * presence
    : EXIT.scale + (1 - EXIT.scale) * presence
  const scale = presenceScale * bounce
  const flipRadians = flip * Math.PI
  const turning = !motion.flip.instant && Math.abs(Math.sin(flipRadians)) > 0

  return {
    flipRadians,
    liftFraction: turning ? (Math.abs(Math.sin(flipRadians)) / 2) * scale : 0,
    scale,
    opacity: visibleShare,
    shakeFraction:
      motion.shakeAtSeconds === null ? 0 : extremeShakeOffset(nowSeconds - motion.shakeAtSeconds),
    slideTowardViewer: away * (entering ? entranceSlide : EXIT.slide),
    spinRadians: entering ? 0 : away * EXIT.spinRadians,
    settled:
      tweenSettledAt(motion.flip, nowSeconds) &&
      tweenSettledAt(motion.presence, nowSeconds) &&
      !windowOpen(motion.bounceAtSeconds, REVEAL_BOUNCE.durationSeconds, nowSeconds) &&
      !windowOpen(motion.shakeAtSeconds, EXTREME_SHAKE.durationSeconds, nowSeconds),
  }
}
