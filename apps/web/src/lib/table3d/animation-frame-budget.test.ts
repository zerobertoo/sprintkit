import { describe, expect, it } from 'vitest'
import { type AnimationFrameBudget, createAnimationFrameBudget } from './animation-frame-budget.ts'

function animate(budget: AnimationFrameBudget, gaps: number[]) {
  let tripped = false
  for (const gap of gaps) {
    budget.markAnimating()
    tripped = budget.record(gap)
  }
  return tripped
}

describe('createAnimationFrameBudget', () => {
  it('holds when animation frames keep up', () => {
    expect(animate(createAnimationFrameBudget(), Array(200).fill(16))).toBe(false)
  })

  it('trips when a third of the animation frames run slow', () => {
    const gaps = [...Array(48).fill(16), ...Array(20).fill(40)]
    expect(animate(createAnimationFrameBudget(), gaps)).toBe(true)
  })

  it('never judges a frame that no animation asked for, however short the idle gap', () => {
    const budget = createAnimationFrameBudget()
    const results = Array.from({ length: 300 }, () => budget.record(200))
    expect(results).not.toContain(true)
  })

  it('judges only the one frame after each mark', () => {
    const budget = createAnimationFrameBudget()
    animate(budget, Array(100).fill(16))
    const results = Array.from({ length: 100 }, () => budget.record(200))
    expect(results).not.toContain(true)
  })

  it('ignores the warm-up frames', () => {
    const gaps = [...Array(8).fill(300), ...Array(100).fill(16)]
    expect(animate(createAnimationFrameBudget(), gaps)).toBe(false)
  })

  it('ignores the pause of an animation that a hidden tab interrupted', () => {
    expect(animate(createAnimationFrameBudget(), Array(120).fill(5000))).toBe(false)
  })

  it('stays tripped', () => {
    const budget = createAnimationFrameBudget()
    animate(budget, Array(120).fill(60))
    expect(animate(budget, Array(200).fill(16))).toBe(true)
  })
})
