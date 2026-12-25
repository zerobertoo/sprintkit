import { describe, expect, it } from 'vitest'
import { layoutTags, offscreenSides, type TagAnchor } from './tag-layout.ts'

const stage = { width: 800, height: 600 }
const tag = { width: 120, height: 48 }
const anchor = (id: string, x: number, y: number, behind = false): TagAnchor => ({
  id,
  x,
  y,
  behind,
})

function overlaps(boxes: { x: number; y: number }[]): boolean {
  return boxes.some((first, index) =>
    boxes
      .slice(index + 1)
      .some(
        (second) =>
          Math.abs(first.x - second.x) < tag.width && Math.abs(first.y - second.y) < tag.height,
      ),
  )
}

describe('layoutTags', () => {
  it('goes back above its head once there is clearly room', () => {
    const crowded = layoutTags([anchor('a', 400, 300), anchor('b', 400, 300)], stage, tag)
    const apart = [anchor('a', 400, 300), anchor('b', 650, 300)]
    expect(layoutTags(apart, stage, tag, crowded).get('b')).toMatchObject({ x: 590, y: 252 })
  })

  it('centres a tag above its anchor', () => {
    expect(layoutTags([anchor('a', 400, 300)], stage, tag).get('a')).toMatchObject({
      x: 340,
      y: 252,
      edge: null,
    })
  })

  it('stacks tags that would cover each other', () => {
    const placed = layoutTags([anchor('a', 400, 300), anchor('b', 400, 300)], stage, tag)
    expect(overlaps([...placed.values()])).toBe(false)
  })

  it('pins to the other side someone behind the camera, whose projection is mirrored', () => {
    const placed = layoutTags([anchor('a', 700, 300, true)], stage, tag)
    expect(placed.get('a')).toMatchObject({ x: 0, edge: 'left' })
  })

  it('pins someone out of the frame to the side they are on', () => {
    const placed = layoutTags([anchor('a', 2000, 300)], stage, tag)
    expect(placed.get('a')).toMatchObject({ x: 680, edge: 'right' })
  })

  it('keeps who is on top while two heads cross', () => {
    const first = layoutTags([anchor('a', 400, 300), anchor('b', 402, 298)], stage, tag)
    const second = layoutTags([anchor('a', 400, 298), anchor('b', 402, 300)], stage, tag, first)
    expect(second.get('a')?.shift).toEqual(first.get('a')?.shift)
    expect(second.get('b')?.shift).toEqual(first.get('b')?.shift)
  })

  it('keeps who is on top while two heads cross', () => {
    const first = layoutTags([anchor('a', 400, 300), anchor('b', 402, 298)], stage, tag)
    const second = layoutTags([anchor('a', 400, 298), anchor('b', 402, 300)], stage, tag, first)
    expect(second.get('a')?.shift).toEqual(first.get('a')?.shift)
    expect(second.get('b')?.shift).toEqual(first.get('b')?.shift)
  })

  it('keeps a crowd on the stage without overlaps', () => {
    const crowd = Array.from({ length: 17 }, (_unused, index) => anchor(`p${index}`, 400, 40))
    const boxes = [...layoutTags(crowd, stage, tag).values()]
    for (const { x, y } of boxes) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(stage.width - tag.width)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(stage.height - tag.height)
    }
    expect(overlaps(boxes)).toBe(false)
  })
})

describe('layoutTags around the HUD', () => {
  it('does not go home while its head only just cleared a blocked area', () => {
    const block = { x: 300, y: 0, width: 200, height: 160 }
    const covered = layoutTags([anchor('a', 400, 100)], stage, tag, undefined, [block])
    const justClear = layoutTags([anchor('a', 565, 100)], stage, tag, covered, [block])
    expect(justClear.get('a')?.shift).not.toEqual({ x: 0, y: 0 })
    const clear = layoutTags([anchor('a', 620, 100)], stage, tag, justClear, [block])
    expect(clear.get('a')?.shift).toEqual({ x: 0, y: 0 })
  })

  it('moves a tag off a blocked area', () => {
    const stage = { width: 800, height: 600 }
    const tag = { width: 100, height: 40 }
    const block = { x: 300, y: 0, width: 200, height: 160 }
    const placed = layoutTags([{ id: 'a', x: 400, y: 100, behind: false }], stage, tag, undefined, [
      block,
    ]).get('a')
    const overlaps =
      placed !== undefined &&
      placed.x < block.x + block.width &&
      placed.x + tag.width > block.x &&
      placed.y < block.y + block.height &&
      placed.y + tag.height > block.y
    expect(overlaps).toBe(false)
  })
})

describe('people out of the frame', () => {
  it('take no room from the tags on screen, nor from each other', () => {
    const placed = layoutTags(
      [anchor('out', -50, 300), anchor('also-out', -900, 300), anchor('in', 40, 300)],
      stage,
      tag,
    )
    expect(placed.get('also-out')).toMatchObject({ x: 0, y: 252 })
    expect(placed.get('in')?.shift).toEqual({ x: 0, y: 0 })
  })

  it('are counted by the side they are on', () => {
    const placed = layoutTags(
      [
        anchor('a', -50, 300),
        anchor('b', 400, 300),
        anchor('c', 900, 300),
        anchor('d', 700, 300, true),
      ],
      stage,
      tag,
    )
    expect(offscreenSides(placed)).toEqual({ left: ['a', 'd'], right: ['c'] })
  })

  it('stay off the HUD, where focus would show them', () => {
    const block = { x: 0, y: 200, width: 100, height: 120 }
    const spot = layoutTags([anchor('out', -50, 300)], stage, tag, undefined, [block]).get('out')
    expect(spot && spot.y + tag.height <= block.y).toBe(true)
  })
})
