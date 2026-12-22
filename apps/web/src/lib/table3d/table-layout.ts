import { GROUP_RESULTS_BLOCK_HEIGHT, tableAreaHeight } from '../seat-layout.ts'
import type { PixelPoint } from '../throws/flight.ts'
import { fitCameraDistance } from './camera-fit.ts'
import { worldToScreen } from './project.ts'
import { RING_RADIUS_X, RING_RADIUS_Z, seatRingPositions } from './seat-ring.ts'

interface Vector3Like {
  x: number
  y: number
  z: number
}

export interface Table3dBox {
  width: number
  height: number
}

export interface Table3dCamera {
  position: Vector3Like
  target: Vector3Like
  fovDegrees: number
  aspect: number
  near: number
  far: number
}

interface BoxRect {
  left: number
  top: number
  width: number
  height: number
}

export interface Table3dLayout {
  box: Table3dBox
  camera: Table3dCamera
  // Pixel centres inside the box, in the order of the participants (viewer first).
  seats: PixelPoint[]
  seatSize: Table3dBox
  center: PixelPoint
  centerSize: Table3dBox
  felt: BoxRect
  // The table's silhouette in box pixels, where the consensus outline is drawn.
  outline: PixelPoint[]
  fits: boolean
}

// The stadium felt: a rectangle with half-circle ends. With its rail it stays far enough inside the
// seat ring that the names hanging under the far seats stay off the wood.
export const TABLE3D_FELT = { halfWidth: 3.85, halfDepth: 1.85 } as const
export const TABLE3D_RAIL_WIDTH = 0.32
export const TABLE3D_FELT_THICKNESS = 0.12
export const TABLE3D_RAIL_HEIGHT = 0.22
export const TABLE3D_RAIL_BEVEL = 0.08
// The gap between the wood and the consensus outline, as `outline-offset` leaves on the 2D table.
const OUTLINE_GAP = 0.06

// The facilitator's controls sit in a bar under the box; its height is reserved for everybody.
export const TABLE3D_CONTROL_BAR_HEIGHT = 96
export const TABLE3D_CONTROL_BAR_GAP = 12
// The 2D height check leaves out the card note row above the table (46px, always reserved, plus the
// 24px gap under it) and keeps the room's 32px bottom padding. Without groups nothing follows the 3D
// table before the reveal, so it takes that padding too (the room table cancels it with a negative
// margin, or the page would scroll); with groups the results sit there.
const CARD_NOTE_ROW_HEIGHT = 46 + 24
const ROOM_BOTTOM_PADDING = 32
// With groups the room shows the group controls above the table, then a 24px gap. They are min-h-11
// items about 1170px wide in all for the facilitator (pt-BR is the widest), so they wrap to two rows
// with a 4px gap below the widest column. The pinned deck also gets a 24px turn row with a 4px gap, and
// the group results show under the table from the first round.
const GROUP_CONTROLS_ROW_HEIGHT = 44
const GROUP_CONTROLS_ROW_GAP = 4
const GROUP_CONTROLS_SINGLE_ROW_MIN_WIDTH = 1167
const GROUP_CONTROLS_GAP_UNDER = 24
const DECK_GROUP_ROW_HEIGHT = 24 + 4

function groupRowsHeight(columnWidth: number): number {
  const controlRows = columnWidth >= GROUP_CONTROLS_SINGLE_ROW_MIN_WIDTH ? 1 : 2
  return (
    controlRows * GROUP_CONTROLS_ROW_HEIGHT +
    (controlRows - 1) * GROUP_CONTROLS_ROW_GAP +
    GROUP_CONTROLS_GAP_UNDER +
    DECK_GROUP_ROW_HEIGHT +
    GROUP_RESULTS_BLOCK_HEIGHT
  )
}

const BOX_HEIGHT_RATIO = 0.7
const FOV_DEGREES = 40
const ELEVATION_RADIANS = (62 * Math.PI) / 180
// Aiming a little toward the viewer balances the near side, which perspective draws larger.
const TARGET_DEPTH = 0.35
const NEAR_PLANE = 0.1
const FAR_PLANE = 100
const BOX_EDGE_PADDING = 4
const RING_FIT_SAMPLES = 48
const RING_FIT_PULL_BACK = 1.005
const RING_FIT_MAX_STEPS = 200

// Seat footprint in pixels: the 44px avatar, 4px of badges hanging over its top, a 2px gap and one 18px
// name chip (12px text); the column is w-[5.5rem]. The group badge row adds 18px.
const SEAT_WIDTH = 88
const SEAT_HEIGHT = 4 + 44 + 2 + 18
const GROUP_BADGE_ROW_HEIGHT = 18

/**
 * The room a seat takes on the 3D table: the single source for the fit check, the card plan and the
 * reserved camera margin.
 * @param withGroups whether the seat carries the group badge row
 */
export function table3dSeatFootprint(withGroups: boolean): Table3dBox {
  return { width: SEAT_WIDTH, height: SEAT_HEIGHT + (withGroups ? GROUP_BADGE_ROW_HEIGHT : 0) }
}

const TALLEST_SEAT = table3dSeatFootprint(true)

// What stays on the felt (w-[16rem]): the title and the status line under it (4px margin and a 16px
// line). Neither wraps (nowrap in the 3D branch): "Your vote is on the table" takes 254 of the 256px, and a
// wider fallback font spills over both sides of the centred line instead of adding a second line.
const FELT_CENTER_SIZE: Table3dBox = { width: 256, height: 30 + 4 + 16 }
const FELT_OUTLINE_SAMPLES = 24

/**
 * The reserved box: proportional to the column width, but never taller than the room left above the
 * deck once the control bar (and the group rows, when there are groups) have their share.
 */
export function table3dBoxSize(
  columnWidth: number,
  viewportHeight: number,
  withGroups: boolean,
): Table3dBox {
  const heightLeft =
    tableAreaHeight(viewportHeight) +
    (withGroups ? 0 : ROOM_BOTTOM_PADDING) -
    CARD_NOTE_ROW_HEIGHT -
    TABLE3D_CONTROL_BAR_HEIGHT -
    TABLE3D_CONTROL_BAR_GAP -
    (withGroups ? groupRowsHeight(columnWidth) : 0)
  return {
    width: columnWidth,
    height: Math.max(0, Math.round(Math.min(columnWidth * BOX_HEIGHT_RATIO, heightLeft))),
  }
}

// The camera depends on the box alone, so seats joining never move the table.
function table3dCameraFor(box: Table3dBox): Table3dCamera {
  const usableWidth = Math.max(1, box.width - TALLEST_SEAT.width - 2 * BOX_EDGE_PADDING)
  const usableHeight = Math.max(1, box.height - TALLEST_SEAT.height - 2 * BOX_EDGE_PADDING)
  const aspect = box.width / Math.max(1, box.height)
  const fittedDistance = fitCameraDistance({
    aspect,
    fovDegrees: FOV_DEGREES,
    halfWidth: (RING_RADIUS_X * box.width) / usableWidth,
    halfDepth: (RING_RADIUS_Z * Math.sin(ELEVATION_RADIANS) * box.height) / usableHeight,
  })
  const cameraAt = (distance: number): Table3dCamera => ({
    position: {
      x: 0,
      y: Math.sin(ELEVATION_RADIANS) * distance,
      z: TARGET_DEPTH + Math.cos(ELEVATION_RADIANS) * distance,
    },
    target: { x: 0, y: 0, z: TARGET_DEPTH },
    fovDegrees: FOV_DEGREES,
    aspect,
    near: NEAR_PLANE,
    far: FAR_PLANE,
  })
  // The fit above is linear, but perspective draws the near seat lower than that, so it could end a few
  // pixels past the box: the table is pulled back until every spot of the ring keeps its whole seat inside.
  let distance = fittedDistance
  for (let step = 0; step < RING_FIT_MAX_STEPS; step += 1) {
    if (ringSeatsInside(cameraAt(distance), box)) break
    distance *= RING_FIT_PULL_BACK
  }
  return cameraAt(distance)
}

function ringSeatsInside(camera: Table3dCamera, box: Table3dBox): boolean {
  const viewProjection = viewProjectionOf(camera)
  const halfWidth = TALLEST_SEAT.width / 2
  const halfHeight = TALLEST_SEAT.height / 2
  return Array.from({ length: RING_FIT_SAMPLES }, (_unused, sample) => {
    const angle = (sample / RING_FIT_SAMPLES) * 2 * Math.PI
    const point = worldToScreen(
      { x: Math.cos(angle) * RING_RADIUS_X, y: 0, z: Math.sin(angle) * RING_RADIUS_Z },
      viewProjection,
      box,
    )
    return (
      point !== null &&
      point.x - halfWidth >= 0 &&
      point.x + halfWidth <= box.width &&
      point.y - halfHeight >= 0 &&
      point.y + halfHeight <= box.height
    )
  }).every(Boolean)
}

function subtract(first: Vector3Like, second: Vector3Like): Vector3Like {
  return { x: first.x - second.x, y: first.y - second.y, z: first.z - second.z }
}

function cross(first: Vector3Like, second: Vector3Like): Vector3Like {
  return {
    x: first.y * second.z - first.z * second.y,
    y: first.z * second.x - first.x * second.z,
    z: first.x * second.y - first.y * second.x,
  }
}

function dot(first: Vector3Like, second: Vector3Like): number {
  return first.x * second.x + first.y * second.y + first.z * second.z
}

function normalize(vector: Vector3Like): Vector3Like {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1
  return { x: vector.x / length, y: vector.y / length, z: vector.z / length }
}

/**
 * Projection times view for a camera looking at its target with +y up, the same matrix three.js
 * builds from `PerspectiveCamera.lookAt`, so the DOM seats and the drawn table agree.
 * @returns column-major 4x4 elements, as three.js stores them
 */
export function viewProjectionOf(camera: Table3dCamera): number[] {
  const forward = normalize(subtract(camera.position, camera.target))
  const right = normalize(cross({ x: 0, y: 1, z: 0 }, forward))
  const up = cross(forward, right)
  const view = [
    [right.x, right.y, right.z, -dot(right, camera.position)],
    [up.x, up.y, up.z, -dot(up, camera.position)],
    [forward.x, forward.y, forward.z, -dot(forward, camera.position)],
    [0, 0, 0, 1],
  ]
  const top = camera.near * Math.tan((camera.fovDegrees * Math.PI) / 360)
  const depth = camera.far - camera.near
  const projection = [
    [camera.near / (top * camera.aspect), 0, 0, 0],
    [0, camera.near / top, 0, 0],
    [0, 0, -(camera.far + camera.near) / depth, (-2 * camera.far * camera.near) / depth],
    [0, 0, -1, 0],
  ]
  const elements: number[] = []
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0
      for (let step = 0; step < 4; step += 1) {
        sum += (projection[row]?.[step] ?? 0) * (view[step]?.[column] ?? 0)
      }
      elements.push(sum)
    }
  }
  return elements
}

function stadiumOutline(halfWidth: number, halfDepth: number): Vector3Like[] {
  const endCenterX = halfWidth - halfDepth
  return Array.from({ length: FELT_OUTLINE_SAMPLES * 2 }, (_unused, index) => {
    const angle =
      -Math.PI / 2 + ((index % FELT_OUTLINE_SAMPLES) / (FELT_OUTLINE_SAMPLES - 1)) * Math.PI
    const side = index < FELT_OUTLINE_SAMPLES ? 1 : -1
    return {
      x: side * (endCenterX + Math.cos(angle) * halfDepth),
      y: 0,
      z: Math.sin(angle) * halfDepth,
    }
  })
}

// The hull of their projection is the silhouette the camera sees. The bevel only reaches full width on
// the side walls: the two caps keep the rail's own contour.
function tableSlabPoints(): Vector3Like[] {
  const ringAt = (reach: number, y: number) =>
    stadiumOutline(TABLE3D_FELT.halfWidth + reach, TABLE3D_FELT.halfDepth + reach).map((point) => ({
      ...point,
      y,
    }))
  const capReach = TABLE3D_RAIL_WIDTH + OUTLINE_GAP
  const wallReach = capReach + TABLE3D_RAIL_BEVEL
  const wallBottom = -TABLE3D_FELT_THICKNESS
  const wallTop = wallBottom + TABLE3D_RAIL_HEIGHT
  return [
    ...ringAt(wallReach, wallBottom),
    ...ringAt(wallReach, wallTop),
    ...ringAt(capReach, wallBottom - TABLE3D_RAIL_BEVEL),
    ...ringAt(capReach, wallTop + TABLE3D_RAIL_BEVEL),
  ]
}

// Andrew's monotone chain.
function convexHull(points: readonly PixelPoint[]): PixelPoint[] {
  const sorted = [...points].sort((first, second) => first.x - second.x || first.y - second.y)
  const halfHull = (ordered: readonly PixelPoint[]) => {
    const hull: PixelPoint[] = []
    for (const point of ordered) {
      while (hull.length > 1) {
        const [before, last] = hull.slice(-2) as [PixelPoint, PixelPoint]
        const turn =
          (last.x - before.x) * (point.y - before.y) - (last.y - before.y) * (point.x - before.x)
        if (turn > 0) break
        hull.pop()
      }
      hull.push(point)
    }
    return hull.slice(0, -1)
  }
  return [...halfHull(sorted), ...halfHull(sorted.reverse())]
}

function boundsOf(points: readonly PixelPoint[]): BoxRect {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }
}

export function rectAround(point: PixelPoint, size: Table3dBox): BoxRect {
  return {
    left: point.x - size.width / 2,
    top: point.y - size.height / 2,
    width: size.width,
    height: size.height,
  }
}

function rectsOverlap(first: BoxRect, second: BoxRect): boolean {
  return (
    first.left < second.left + second.width &&
    second.left < first.left + first.width &&
    first.top < second.top + second.height &&
    second.top < first.top + first.height
  )
}

function rectInside(rect: BoxRect, box: Table3dBox): boolean {
  return (
    rect.left >= 0 &&
    rect.top >= 0 &&
    rect.left + rect.width <= box.width &&
    rect.top + rect.height <= box.height
  )
}

/**
 * Where the seats and the title go on the 3D table, and whether they fit there without overlapping
 * each other or the title. When they do not, the 3D table is not offered.
 */
export function table3dLayout({
  seatCount,
  box,
  withGroups,
}: {
  seatCount: number
  box: Table3dBox
  withGroups: boolean
}): Table3dLayout {
  const camera = table3dCameraFor(box)
  const viewProjection = viewProjectionOf(camera)
  const project = (point: Vector3Like) => worldToScreen(point, viewProjection, box)
  const projectedSeats = seatRingPositions(seatCount).map(({ x, z }) => project({ x, y: 0, z }))
  const projectedCenter = project({ x: 0, y: 0, z: 0 })
  const projectedFelt = stadiumOutline(TABLE3D_FELT.halfWidth, TABLE3D_FELT.halfDepth).map(project)
  const outline = convexHull(
    tableSlabPoints()
      .map(project)
      .filter((point): point is PixelPoint => point !== null),
  )
  const seatSize = table3dSeatFootprint(withGroups)
  const seats = projectedSeats.filter((seat): seat is PixelPoint => seat !== null)
  const feltPoints = projectedFelt.filter((point): point is PixelPoint => point !== null)
  const center = projectedCenter ?? { x: box.width / 2, y: box.height / 2 }
  const allVisible =
    box.width > 0 &&
    box.height > 0 &&
    seats.length === projectedSeats.length &&
    feltPoints.length === projectedFelt.length &&
    projectedCenter !== null

  const seatRects = seats.map((seat) => rectAround(seat, seatSize))
  const centerRect = rectAround(center, FELT_CENTER_SIZE)
  const fits =
    allVisible &&
    seatRects.every((rect) => rectInside(rect, box) && !rectsOverlap(rect, centerRect)) &&
    seatRects.every((rect, index) =>
      seatRects.slice(index + 1).every((other) => !rectsOverlap(rect, other)),
    )

  return {
    box,
    camera,
    seats,
    seatSize,
    center,
    centerSize: FELT_CENTER_SIZE,
    felt: boundsOf(feltPoints),
    outline,
    fits,
  }
}
