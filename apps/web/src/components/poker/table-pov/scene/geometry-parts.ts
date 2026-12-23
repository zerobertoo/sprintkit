import {
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  Quaternion,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Point = [number, number, number]

const UP = new Vector3(0, 1, 0)

// Every part of a model is painted per vertex and merged, so it costs a handful of draw calls.
export function painted(geometry: BufferGeometry, color: string, matrix?: Matrix4): BufferGeometry {
  if (matrix) geometry.applyMatrix4(matrix)
  const { r, g, b } = new Color(color)
  const count = geometry.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  for (let vertex = 0; vertex < count; vertex += 1) colors.set([r, g, b], vertex * 3)
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

export function placed(position: Point, scale: Point = [1, 1, 1]): Matrix4 {
  return new Matrix4().compose(new Vector3(...position), new Quaternion(), new Vector3(...scale))
}

export function turned(position: Point, axis: Vector3, angle: number): Matrix4 {
  return new Matrix4().compose(
    new Vector3(...position),
    new Quaternion().setFromAxisAngle(axis, angle),
    new Vector3(1, 1, 1),
  )
}

export function limb(from: Point, to: Point, radius: number, color: string): BufferGeometry {
  const start = new Vector3(...from)
  const direction = new Vector3(...to).sub(start)
  const length = direction.length()
  const turn = new Quaternion().setFromUnitVectors(UP, direction.clone().normalize())
  const middle = start.addScaledVector(direction, 0.5)
  return painted(
    new CapsuleGeometry(radius, length, 4, 10),
    color,
    new Matrix4().compose(middle, turn, new Vector3(1, 1, 1)),
  )
}

// A tapered cylinder running from one point to another.
export function rod(
  from: Point,
  to: Point,
  topRadius: number,
  bottomRadius: number,
  color: string,
): BufferGeometry {
  const start = new Vector3(...from)
  const direction = new Vector3(...to).sub(start)
  const length = direction.length()
  const turn = new Quaternion().setFromUnitVectors(UP, direction.clone().normalize())
  return painted(
    new CylinderGeometry(topRadius, bottomRadius, length, 14),
    color,
    new Matrix4().compose(start.addScaledVector(direction, 0.5), turn, new Vector3(1, 1, 1)),
  )
}

export function lathed(
  profile: [number, number][],
  color: string,
  position: Point,
): BufferGeometry {
  const points = profile.map(([x, y]) => new Vector2(x, y))
  return painted(new LatheGeometry(points, 36), color, placed(position))
}

/** A box with soft edges, which is what most of the furniture is made of. */
export function box(
  size: Point,
  position: Point,
  color: string,
  radius = 0.012,
  rotation: Point = [0, 0, 0],
): BufferGeometry {
  const thinnest = Math.min(...size)
  // on a sliver the rounding cannot be seen, only paid for
  const segments = thinnest < 0.03 ? 1 : 3
  const rounded = new RoundedBoxGeometry(...size, segments, Math.min(radius, thinnest / 2.1))
  const matrix = new Matrix4()
    .makeRotationFromEuler(new Euler(...rotation))
    .setPosition(...position)
  return painted(rounded, color, matrix)
}

export function shade(color: string, factor: number): string {
  return `#${new Color(color).multiplyScalar(factor).getHexString()}`
}

/** Moves a model built facing +z to its place in the room. */
export function stood(parts: BufferGeometry[], position: Point, yaw: number): BufferGeometry[] {
  const matrix = new Matrix4().makeRotationY(yaw).setPosition(...position)
  for (const part of parts) part.applyMatrix4(matrix)
  return parts
}

/**
 * A surface sampled over a grid, facing +z when u grows to the right and v grows downwards.
 *
 * @param columns - cells along u
 * @param rows - cells along v
 * @param pointAt - position for u and v, both from 0 to 1
 * @param colorAt - colour for u and v
 */
export function surface(
  columns: number,
  rows: number,
  pointAt: (u: number, v: number) => Point,
  colorAt: (u: number, v: number) => Color,
): BufferGeometry {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      positions.push(...pointAt(column / columns, row / rows))
      const { r, g, b } = colorAt(column / columns, row / rows)
      colors.push(r, g, b)
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const here = row * (columns + 1) + column
      const below = here + columns + 1
      indices.push(here, below, here + 1, here + 1, below, below + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  // unused, but merging needs the same attributes on every part
  geometry.setAttribute('uv', new Float32BufferAttribute((positions.length / 3) * 2, 2))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function merged(parts: BufferGeometry[]): BufferGeometry {
  // Merging takes indexed or plain parts, never both.
  const mixed = parts.some((part) => part.index) && parts.some((part) => !part.index)
  const uniform = mixed ? parts.map((part) => (part.index ? part.toNonIndexed() : part)) : parts
  const whole = mergeGeometries(uniform)
  for (const part of [...parts, ...uniform]) part.dispose()
  return whole
}
