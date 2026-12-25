import { describe, expect, it } from 'vitest'
import { clampLook, lookAfterDrag, lookAfterKey, povFov, povPose } from './camera.ts'
import { povSeats, tableSizeFor } from './seating.ts'

const degrees = (radians: number) => Math.round((radians * 180) / Math.PI)
const anglesOf = (count: number) => povSeats(count).map((seat) => degrees(seat.angle) % 360)

describe('povSeats', () => {
  it('seats the only colleague across the table', () => {
    expect(anglesOf(2)).toEqual([90, 270])
  })

  it('gives everyone an equal share of a table that is not crowded', () => {
    expect(anglesOf(3)).toEqual([90, 210, 330])
    expect(anglesOf(4)).toEqual([90, 180, 270, 0])
  })

  it('keeps five to seven people across the far half of the table', () => {
    expect(anglesOf(5)).toEqual([90, 202, 247, 293, 337])
    expect(anglesOf(6)).toEqual([90, 198, 234, 270, 306, 342])
    expect(anglesOf(7)).toEqual([90, 195, 225, 255, 285, 315, 345])
    for (const seat of [...povSeats(5).slice(1), ...povSeats(7).slice(1)])
      expect(seat.body[2]).toBeLessThan(0)
  })

  it('goes back to the full oval at eight', () => {
    expect(anglesOf(8)[1]).toBe(136)
  })

  it('keeps the neighbours of a crowd from closing in on the viewer', () => {
    const angles = anglesOf(12)
    expect(angles[1]).toBe(136)
    expect(angles.at(-1)).toBe(44)
  })

  it('lays every card the same way in from its own edge', () => {
    const [viewer, , across] = povSeats(4)
    const { rz } = tableSizeFor(4)
    expect(rz - (viewer?.card[2] ?? 0)).toBeCloseTo(rz + (across?.card[2] ?? 0))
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

  it('keeps the field of view between 48 and 66 degrees', () => {
    expect(povFov(18, 390 / 800)).toBe(66)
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
})
