import { describe, expect, it } from 'vitest'
import { layoutTags, type TagAnchor } from './tag-layout.ts'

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
  it('centres a tag above its anchor', () => {
    expect(layoutTags([anchor('a', 400, 300)], stage, tag).get('a')).toEqual({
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
