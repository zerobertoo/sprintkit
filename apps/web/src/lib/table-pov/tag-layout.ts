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
  // How far the tag had to move away from its head.
  shift: { x: number; y: number }
}

interface Size {
  width: number
  height: number
}

export interface BlockedArea extends Size {
  x: number
  y: number
}

interface Spot {
  x: number
  y: number
}

export const TAG_SIZE = { width: 128, height: 48 } as const

const GAP = 4
// Moving a tag down covers the face it names, so it costs more than moving it up.
const DOWNWARD_PENALTY = 3
// Extra room needed before a moved tag returns home, so it does not flicker at the boundary.
const RETURN_MARGIN = 24

const clamp = (value: number, max: number) => Math.min(Math.max(0, value), Math.max(0, max))

function edgeOf(anchor: TagAnchor, stage: Size): TagEdge {
  // Behind the camera the projection is mirrored.
  if (anchor.behind) return anchor.x > stage.width / 2 ? 'left' : 'right'
  if (anchor.x < 0) return 'left'
  return anchor.x > stage.width ? 'right' : null
}

function isFree(
  spot: Spot,
  taken: Spot[],
  tag: Size,
  blocked: readonly BlockedArea[],
  margin = 0,
): boolean {
  const covered = blocked.some(
    (area) =>
      spot.x < area.x + area.width + margin &&
      spot.x + tag.width > area.x - margin &&
      spot.y < area.y + area.height + margin &&
      spot.y + tag.height > area.y - margin,
  )
  if (covered) return false
  return !taken.some(
    (other) =>
      Math.abs(other.x - spot.x) < tag.width + margin &&
      Math.abs(other.y - spot.y) < tag.height + margin,
  )
}

function freeSpotNear(
  wanted: Spot,
  taken: Spot[],
  stage: Size,
  tag: Size,
  blocked: readonly BlockedArea[],
): Spot {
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
      if (cost >= bestCost || !isFree({ x, y }, taken, tag, blocked)) continue
      best = { x, y }
      bestCost = cost
    }
  }
  return best
}

/**
 * Places one name tag per person: above their head, never on top of another tag while the stage has
 * room. Whoever is out of the frame is pinned to their side, unseen, and takes no room there.
 *
 * @param anchors - in a stable order, which decides who keeps the spot over a head
 * @param previous - the last result, so a tag that had to move stays put instead of hopping
 */
export function layoutTags(
  anchors: TagAnchor[],
  stage: Size,
  tag: Size,
  previous: ReadonlyMap<string, PlacedTag> = new Map(),
  blocked: readonly BlockedArea[] = [],
): Map<string, PlacedTag> {
  const placed = new Map<string, PlacedTag>()
  for (const anchor of anchors) {
    const edge = edgeOf(anchor, stage)
    let x = anchor.x - tag.width / 2
    if (edge) x = edge === 'left' ? 0 : stage.width - tag.width
    const home = {
      x: clamp(x, stage.width - tag.width),
      y: clamp(anchor.y - tag.height, stage.height - tag.height),
    }
    if (edge) {
      // Only focus or a reaction shows it, and it must not come up under a control.
      const spot = isFree(home, [], tag, blocked)
        ? home
        : freeSpotNear(home, [], stage, tag, blocked)
      placed.set(anchor.id, { ...spot, edge, shift: { x: 0, y: 0 } })
      continue
    }
    const taken = [...placed.values()].filter((other) => !other.edge)
    const shift = previous.get(anchor.id)?.shift
    const moved = shift && (shift.x !== 0 || shift.y !== 0)
    let spot: Spot = home
    if (!isFree(home, taken, tag, blocked, moved ? RETURN_MARGIN : 0)) {
      const kept = moved && {
        x: clamp(home.x + shift.x, stage.width - tag.width),
        y: clamp(home.y + shift.y, stage.height - tag.height),
      }
      spot =
        kept && isFree(kept, taken, tag, blocked)
          ? kept
          : freeSpotNear(kept || home, taken, stage, tag, blocked)
    }
    placed.set(anchor.id, { ...spot, edge, shift: { x: spot.x - home.x, y: spot.y - home.y } })
  }
  return placed
}

export interface OffscreenSides {
  left: string[]
  right: string[]
}

export function offscreenSides(placed: ReadonlyMap<string, PlacedTag>): OffscreenSides {
  const sides: OffscreenSides = { left: [], right: [] }
  for (const [id, { edge }] of placed) if (edge) sides[edge].push(id)
  return sides
}
