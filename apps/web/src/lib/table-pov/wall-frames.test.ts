import { WALL_PICTURE_SLOTS } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { wallFramesFor } from './wall-frames.ts'

const room = { rz: 1.6, wall: -4.8, halfWidth: 7 }
const frames = wallFramesFor(room)
const frameAt = (slot: string) => {
  const frame = frames.find((candidate) => candidate.slot === slot)
  if (!frame) throw new Error(`no frame for ${slot}`)
  return frame
}

describe('wallFramesFor', () => {
  it('hangs one frame per picture slot', () => {
    expect(frames.map((frame) => frame.slot).sort()).toEqual([...WALL_PICTURE_SLOTS].sort())
  })

  it('keeps the two frames of the right wall apart', () => {
    const landscape = frameAt('landscape')
    const portrait = frameAt('portrait')
    expect(landscape.x).toBe(room.halfWidth)
    expect(portrait.x).toBe(room.halfWidth)
    expect(Math.abs(landscape.z - portrait.z)).toBeGreaterThan(
      (landscape.width + portrait.width) / 2,
    )
  })

  it('puts the square on the left wall and the panorama on the back one', () => {
    expect(frameAt('square')).toMatchObject({ x: -room.halfWidth, z: room.rz + 0.5 })
    expect(frameAt('panorama')).toMatchObject({ x: -room.halfWidth * 0.5, z: -room.wall })
  })
})
