import { createFrameBudget } from '../effects/frame-budget.ts'

// A hidden tab stops the frames mid animation, so the frame that resumes it says nothing about speed.
const MAX_ANIMATION_GAP_MS = 1000
// The first frames pay for shader compiles and texture uploads, which every device has to do once.
const WARM_UP_FRAMES = 8

export interface AnimationFrameBudget {
  /** The current frame left something moving, so the gap to the next one is a frame time. */
  markAnimating: () => void
  /** Called at the start of every frame; returns true once the budget tripped, and stays true. */
  record: (gapMs: number) => boolean
}

/**
 * Feeds the shared frame budget only with frames that belong to an animation. The scene renders on
 * demand, so the gap before any other frame is idle time.
 */
export function createAnimationFrameBudget(slowMs?: number): AnimationFrameBudget {
  const budget = createFrameBudget({ slowMs })
  let animating = false
  let judged = 0
  let tripped = false

  return {
    markAnimating() {
      animating = true
    },
    record(gapMs) {
      const continuesAnimation = animating
      animating = false
      if (tripped || !continuesAnimation || gapMs >= MAX_ANIMATION_GAP_MS) return tripped
      judged += 1
      if (judged > WARM_UP_FRAMES) tripped = budget.record(gapMs)
      return tripped
    },
  }
}
