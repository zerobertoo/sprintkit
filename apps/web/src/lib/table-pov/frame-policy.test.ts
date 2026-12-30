import { describe, expect, it } from 'vitest'
import { createPovBudget, FRAME_RATE, frameRateFor, POV_BUDGET_LEVEL } from './frame-policy.ts'

const still = { hasIdleMotion: false, calm: false, tabVisible: true }

describe('frameRateFor', () => {
  it('pauses a hidden tab whatever is going on', () => {
    expect(frameRateFor({ ...still, hasIdleMotion: true, tabVisible: false })).toBe(
      FRAME_RATE.paused,
    )
  })

  it('runs idle motion at the idle rate', () => {
    expect(frameRateFor({ ...still, hasIdleMotion: true })).toBe(FRAME_RATE.idle)
  })

  it('renders on demand when calm or when nothing animates', () => {
    expect(frameRateFor({ ...still, calm: true, hasIdleMotion: true })).toBe(FRAME_RATE.demand)
    expect(frameRateFor(still)).toBe(FRAME_RATE.demand)
  })
})

describe('createPovBudget', () => {
  const run = (
    budget: ReturnType<typeof createPovBudget>,
    frames: number,
    gapMs: number,
    rate: Parameters<ReturnType<typeof createPovBudget>['record']>[1],
  ) => {
    let level = budget.record(gapMs, rate)
    for (let frame = 1; frame < frames; frame += 1) level = budget.record(gapMs, rate)
    return level
  }

  it('does not count idle frames as slow ones', () => {
    expect(run(createPovBudget(), 200, 33, FRAME_RATE.idle)).toBe(POV_BUDGET_LEVEL.ok)
  })

  it('keeps a fast stage as it is', () => {
    expect(run(createPovBudget(), 200, 16, FRAME_RATE.full)).toBe(POV_BUDGET_LEVEL.ok)
  })

  it('reduces the stage first, and only then gives up on it', () => {
    const budget = createPovBudget()
    expect(run(budget, 80, 33, FRAME_RATE.full)).toBe(POV_BUDGET_LEVEL.reduced)
    expect(run(budget, 80, 33, FRAME_RATE.full)).toBe(POV_BUDGET_LEVEL.off)
  })

  it('stays reduced when the lighter stage keeps up', () => {
    const budget = createPovBudget()
    run(budget, 80, 33, FRAME_RATE.full)
    expect(run(budget, 200, 16, FRAME_RATE.full)).toBe(POV_BUDGET_LEVEL.reduced)
  })

  it('does not take a browser that caps its frames for a slow device', () => {
    expect(
      run(
        createPovBudget(() => 1000 / 30),
        200,
        34,
        FRAME_RATE.full,
      ),
    ).toBe(POV_BUDGET_LEVEL.ok)
  })

  it('still catches a slow stage on a capped browser', () => {
    expect(
      run(
        createPovBudget(() => 1000 / 30),
        80,
        67,
        FRAME_RATE.full,
      ),
    ).toBe(POV_BUDGET_LEVEL.reduced)
  })

  it('does not forgive more than a capped display explains', () => {
    expect(
      run(
        createPovBudget(() => 200),
        80,
        67,
        FRAME_RATE.full,
      ),
    ).toBe(POV_BUDGET_LEVEL.reduced)
  })
})
