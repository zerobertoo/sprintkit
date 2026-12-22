import {
  type BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  Quaternion,
  Vector2,
  Vector3,
} from 'three'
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

export function merged(parts: BufferGeometry[]): BufferGeometry {
  // Merging takes indexed or plain parts, never both.
  const mixed = parts.some((part) => part.index) && parts.some((part) => !part.index)
  const uniform = mixed ? parts.map((part) => (part.index ? part.toNonIndexed() : part)) : parts
  const whole = mergeGeometries(uniform)
  for (const part of [...parts, ...uniform]) part.dispose()
  return whole
}
