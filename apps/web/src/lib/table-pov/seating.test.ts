import { describe, expect, it } from 'vitest'
import {
  clampLook,
  headLook,
  lookAfterDrag,
  lookAfterKey,
  parallaxLook,
  povFov,
  povPose,
} from './camera.ts'
import { povSeats, tableSizeFor } from './seating.ts'

const degrees = (radians: number) => Math.round((radians * 180) / Math.PI)
const anglesOf = (count: number) => povSeats(count).map((seat) => degrees(seat.angle) % 360)

describe('povSeats', () => {
  it('seats the only colleague across the table', () => {
    expect(anglesOf(2)).toEqual([90, 270])
  })

  it('keeps both colleagues in front in a room of three', () => {
    expect(anglesOf(3)).toEqual([90, 240, 300])
    expect(
      povSeats(3)
        .slice(1)
        .every((seat) => seat.body[2] < 0),
    ).toBe(true)
  })

  it('puts the neighbours beside the viewer from four people on', () => {
    const angles = anglesOf(8)
    expect(angles[1]).toBe(136)
    expect(angles.at(-1)).toBe(44)
  })

  it('keeps bodies outside the felt and cards inside it', () => {
    const { rx, rz } = tableSizeFor(8)
    for (const seat of povSeats(8)) {
      expect((seat.body[0] / rx) ** 2 + (seat.body[2] / rz) ** 2).toBeGreaterThan(1)
      expect((seat.card[0] / rx) ** 2 + (seat.card[2] / rz) ** 2).toBeLessThan(1)
    }
  })

  it('grows the table with the crowd', () => {
    expect(tableSizeFor(2).rx).toBe(1.9)
    expect(tableSizeFor(18).rx).toBeCloseTo(4.5)
  })
})

describe('camera', () => {
  it('sits behind the viewer looking down at the table', () => {
    const pose = povPose(8)
    expect(pose.position[1]).toBe(1.7)
    expect(pose.position[2]).toBeCloseTo(tableSizeFor(8).rz + 0.95)
    expect(pose.pitch).toBeLessThan(0)
  })

  it('keeps the field of view between 48 and 78 degrees', () => {
    expect(povFov(18, 390 / 800)).toBe(78)
    expect(povFov(2, 4)).toBe(48)
  })

  it('limits how far the head turns', () => {
    expect(clampLook({ yaw: 9, pitch: -9 })).toEqual({ yaw: 1.92, pitch: -0.55 })
    expect(clampLook({ yaw: -9, pitch: 9 })).toEqual({ yaw: -1.92, pitch: 0.45 })
  })
})

describe('looking around', () => {
  const ahead = { yaw: 0, pitch: 0 }

  it('turns with the arrow keys and recentres with Home', () => {
    expect(lookAfterKey(ahead, 'ArrowLeft')).toEqual({ yaw: 0.2, pitch: 0 })
    expect(lookAfterKey(ahead, 'ArrowDown')).toEqual({ yaw: 0, pitch: -0.1 })
    expect(lookAfterKey({ yaw: 1, pitch: 0.2 }, 'Home')).toEqual(ahead)
  })

  it('leaves every other key alone', () => {
    expect(lookAfterKey(ahead, 'n')).toBeNull()
  })

  it('drags the room along with the pointer, within the limits', () => {
    expect(lookAfterDrag(ahead, 100, 0).yaw).toBeCloseTo(0.4)
    expect(lookAfterDrag(ahead, 10000, 10000)).toEqual({ yaw: 1.92, pitch: 0.45 })
  })

  it('keeps the lean inside the look limits', () => {
    expect(headLook({ yaw: 1.92, pitch: 0.45 }, { yaw: 0.42, pitch: 0.09 })).toEqual({
      yaw: 1.92,
      pitch: 0.45,
    })
    expect(headLook({ yaw: 1, pitch: 0 }, { yaw: -0.4, pitch: 0.05 }).yaw).toBeCloseTo(0.6)
  })

  it('leans the head toward the side the pointer is on', () => {
    expect(parallaxLook(1, 0).yaw).toBeCloseTo(-0.42)
    expect(parallaxLook(0, 1).pitch).toBeCloseTo(0.09)
  })
})
