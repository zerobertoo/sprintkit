import { MIN_RETRO_THROW_DISTANCE } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { AIM_STEP, moveAim, resolveThrowPath } from './aim.ts'

describe('moveAim', () => {
  it('moves one step with the arrow keys', () => {
    expect(moveAim({ x: 0.5, y: 0.5 }, 'ArrowRight')).toEqual({ x: 0.5 + AIM_STEP, y: 0.5 })
    expect(moveAim({ x: 0.5, y: 0.5 }, 'ArrowUp')).toEqual({ x: 0.5, y: 0.5 - AIM_STEP })
  })

  it('stays inside the board', () => {
    expect(moveAim({ x: 1, y: 0 }, 'ArrowRight')).toEqual({ x: 1, y: 0 })
    expect(moveAim({ x: 1, y: 0 }, 'ArrowUp')).toEqual({ x: 1, y: 0 })
  })

  it('ignores other keys', () => {
    expect(moveAim({ x: 0.3, y: 0.3 }, 'a')).toEqual({ x: 0.3, y: 0.3 })
  })
})

describe('resolveThrowPath', () => {
  it('uses a real drag as it is', () => {
    expect(resolveThrowPath('tomato', { x: 0.2, y: 0.8 }, { x: 0.7, y: 0.3 })).toEqual({
      from: { x: 0.2, y: 0.8 },
      to: { x: 0.7, y: 0.3 },
    })
  })

  it('turns a tap into a throw from the bottom of the screen', () => {
    const point = { x: 0.6, y: 0.4 }
    expect(resolveThrowPath('paper-ball', point, point)).toEqual({
      from: { x: 0.5, y: 1 },
      to: point,
    })
  })

  it('makes the plane fly in from the left edge, higher than the aim, so it comes in diagonally', () => {
    const point = { x: 0.6, y: 0.6 }
    expect(resolveThrowPath('paper-plane', point, point)).toEqual({
      from: { x: 0, y: 0.35 },
      to: point,
    })
  })

  it('makes the plane fly in from the right edge when the aim is at the left border', () => {
    const point = { x: 0.02, y: 0.6 }
    expect(resolveThrowPath('paper-plane', point, point)).toEqual({
      from: { x: 1, y: 0.35 },
      to: point,
    })
  })

  it('gives nothing when no direction can be made, so the server never sees an invalid path', () => {
    const point = { x: 0.5, y: 1 - MIN_RETRO_THROW_DISTANCE / 2 }
    expect(resolveThrowPath('tomato', point, point)).toBeNull()
  })
})
