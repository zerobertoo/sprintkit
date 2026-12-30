import { createFrameBudget } from '../effects/frame-budget.ts'

// A hidden tab stops the frames mid animation, so the frame that resumes it says nothing about speed.
const MAX_ANIMATION_GAP_MS = 1000
// The first frames pay for shader compiles and texture uploads.
const WARM_UP_FRAMES = 8

export interface AnimationFrameBudget {
  markAnimating: () => void
  /** Call at the start of every frame; returns true once the budget tripped, and stays true. */
  record: (gapMs: number) => boolean
}

/** The scene renders on demand, so only the gap after a frame marked as animating is a frame time. */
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
