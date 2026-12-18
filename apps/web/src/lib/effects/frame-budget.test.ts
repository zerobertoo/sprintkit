import { describe, expect, it } from 'vitest'
import { createFrameBudget } from './frame-budget.ts'

describe('createFrameBudget', () => {
  it('stays within budget for fast frames and before the window fills', () => {
    const budget = createFrameBudget({ windowSize: 10, slowMs: 24, slowShare: 0.3 })
    for (let frame = 0; frame < 9; frame++) expect(budget.record(60)).toBe(false)
  })

  it('stays within budget while few frames are slow', () => {
    const budget = createFrameBudget({ windowSize: 10, slowMs: 24, slowShare: 0.3 })
    const deltas = [16, 16, 16, 40, 16, 16, 40, 16, 16, 16]
    expect(deltas.map((delta) => budget.record(delta)).at(-1)).toBe(false)
  })

  it('trips when enough of a full window is slow, and stays tripped', () => {
    const budget = createFrameBudget({ windowSize: 10, slowMs: 24, slowShare: 0.3 })
    const deltas = [16, 40, 16, 40, 16, 40, 16, 16, 16, 16]
    expect(deltas.map((delta) => budget.record(delta)).at(-1)).toBe(true)
    expect(budget.record(16)).toBe(true)
  })
})
