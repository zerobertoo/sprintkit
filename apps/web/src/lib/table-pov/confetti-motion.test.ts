import { describe, expect, it } from 'vitest'
import {
  CONFETTI_PIECES,
  confettiPieceAt,
  dome,
  landingHeight,
  ledge,
  roomFloor,
  tableTop,
} from './confetti-motion.ts'

const pieces = Array.from({ length: CONFETTI_PIECES }, (_unused, index) => index)
const heightAt = (index: number, seconds: number) => confettiPieceAt(index, seconds).offset[1]

describe('confettiPieceAt', () => {
  it('starts every piece where the ball broke', () => {
    for (const index of pieces) {
      expect(Math.hypot(...confettiPieceAt(index, 0).offset)).toBeCloseTo(0)
    }
  })

  it('throws the pieces apart and mostly upwards', () => {
    const rising = pieces.filter((index) => heightAt(index, 0.15) > 0)
    expect(rising.length).toBeGreaterThan(CONFETTI_PIECES * 0.6)
  })

  it('brings every piece down in the end', () => {
    for (const index of pieces) {
      expect(heightAt(index, 2)).toBeLessThan(heightAt(index, 1))
    }
  })

  it('drifts down at a slow, steady pace once the air has stopped the burst', () => {
    for (const index of pieces) {
      const fall = heightAt(index, 1.6) - heightAt(index, 2)
      expect(fall / 0.4).toBeGreaterThan(0.15)
      expect(fall / 0.4).toBeLessThan(0.8)
    }
  })
})

describe('confettiPieceAt towards the table', () => {
  it('carries the pieces that way, so a hit on someone ends on the table', () => {
    for (const index of pieces) {
      const plain = confettiPieceAt(index, 2).offset
      const pushed = confettiPieceAt(index, 2, [0, 1]).offset
      expect(pushed[2] - plain[2]).toBeGreaterThan(0.25)
      expect(pushed[0]).toBeCloseTo(plain[0])
    }
  })
})

describe('landingHeight', () => {
  const table = tableTop({ rx: 2, rz: 1 }, 0.75)
  const head = dome([0, 1.3, 1.2], 0.2)
  const shoulders = ledge(0, 1.2, 0.25, 1.05)
  const surfaces = [table, roomFloor, head, shoulders]

  it('lands on the table over it and on the floor beyond it', () => {
    expect(landingHeight(0.8, 0.7, 1, 0.5, surfaces)).toBe(0.75)
    expect(landingHeight(0.8, 0.7, 2.5, 0, surfaces)).toBeNull()
    expect(landingHeight(0.05, -0.02, 2.5, 0, surfaces)).toBe(0)
  })

  it('catches on the head and the shoulders only when coming from above', () => {
    expect(landingHeight(1.55, 1.45, 0, 1.2, surfaces)).toBeCloseTo(1.5)
    expect(landingHeight(1.1, 1.0, 0.22, 1.2, surfaces)).toBe(1.05)
    expect(landingHeight(1.3, 1.25, 0, 1.2, surfaces)).toBeNull()
  })
})
