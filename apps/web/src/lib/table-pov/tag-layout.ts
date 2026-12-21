export interface TagAnchor {
  id: string
  // Where the person's head lands on the stage, in pixels.
  x: number
  y: number
  behind: boolean
}

export type TagEdge = 'left' | 'right' | null

export interface PlacedTag {
  // Top-left corner of the tag.
  x: number
  y: number
  edge: TagEdge
}

interface Size {
  width: number
  height: number
}

const GAP = 4
// Moving a tag down covers the face it names, so it costs more than moving it up.
const DOWNWARD_PENALTY = 3

const clamp = (value: number, max: number) => Math.min(Math.max(0, value), Math.max(0, max))

function edgeOf(anchor: TagAnchor, stage: Size): TagEdge {
  // Behind the camera the projection is mirrored.
  if (anchor.behind) return anchor.x > stage.width / 2 ? 'left' : 'right'
  if (anchor.x < 0) return 'left'
  return anchor.x > stage.width ? 'right' : null
}

function freeSpotNear(wanted: PlacedTag, taken: PlacedTag[], stage: Size, tag: Size): PlacedTag {
  const columns = Math.ceil(stage.width / (tag.width + GAP))
  const rows = Math.ceil(stage.height / (tag.height + GAP))
  let best = wanted
  let bestCost = Number.POSITIVE_INFINITY
  for (let column = -columns; column <= columns; column += 1) {
    const x = clamp(wanted.x + column * (tag.width + GAP), stage.width - tag.width)
    for (let row = -rows; row <= rows; row += 1) {
      const y = clamp(wanted.y + row * (tag.height + GAP), stage.height - tag.height)
      const dy = y - wanted.y
      const cost = Math.abs(x - wanted.x) + Math.abs(dy) * (dy > 0 ? DOWNWARD_PENALTY : 1)
      if (cost >= bestCost) continue
      const covers = taken.some(
        (other) => Math.abs(other.x - x) < tag.width && Math.abs(other.y - y) < tag.height,
      )
      if (covers) continue
      best = { ...wanted, x, y }
      bestCost = cost
    }
  }
  return best
}

/**
 * Places one name tag per person: above their head, pinned to a side when they are out of the frame,
 * and never on top of another tag while the stage has room.
 */
export function layoutTags(anchors: TagAnchor[], stage: Size, tag: Size): Map<string, PlacedTag> {
  const placed = new Map<string, PlacedTag>()
  // The nearest heads (lowest on screen) keep their spot; those further back move out of the way.
  for (const anchor of [...anchors].sort((first, second) => second.y - first.y)) {
    const edge = edgeOf(anchor, stage)
    let x = anchor.x - tag.width / 2
    if (edge) x = edge === 'left' ? 0 : stage.width - tag.width
    const wanted = {
      x: clamp(x, stage.width - tag.width),
      y: clamp(anchor.y - tag.height, stage.height - tag.height),
      edge,
    }
    placed.set(anchor.id, freeSpotNear(wanted, [...placed.values()], stage, tag))
  }
  return placed
}
