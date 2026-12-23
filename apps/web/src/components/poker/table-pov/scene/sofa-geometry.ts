import {
  type BufferGeometry,
  Color,
  Euler,
  Float32BufferAttribute,
  MathUtils,
  Matrix4,
} from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { box, limb, type Point, rod, shade, surface } from './geometry-parts.ts'

type Print = (u: number, v: number) => string

const plain =
  (color: string): Print =>
  () =>
    color

const striped =
  (ground: string, stripe: string): Print =>
  (u) =>
    Math.floor(u * 9) % 2 ? stripe : ground

const framed =
  (ground: string, line: string): Print =>
  (u, v) => {
    const fromEdge = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5))
    return fromEdge > 0.27 && fromEdge < 0.37 ? line : ground
  }

/**
 * A square pillow: two sheets sewn at the rim, full in the middle and pulled out at the corners.
 *
 * @param size - width, height and thickness
 * @param print - colour across the front, from 0 to 1 on both sides
 * @param position - where its middle goes
 * @param rotation - lean, turn and tilt
 */
function pillow(
  [width, height, depth]: Point,
  print: Print,
  position: Point,
  rotation: Point,
): BufferGeometry[] {
  const matrix = new Matrix4()
    .makeRotationFromEuler(new Euler(...rotation, 'YXZ'))
    .setPosition(...position)
  return [1, -1].map((face) =>
    surface(
      18,
      18,
      (u, v) => {
        const across = (u * 2 - 1) * face
        const down = v * 2 - 1
        const full = Math.max(0, (1 - across ** 4) * (1 - down ** 4)) ** 0.5
        return [
          (across * width * (1 - 0.09 * (1 - down * down))) / 2,
          (-down * height * (1 - 0.09 * (1 - across * across))) / 2,
          face * full * (depth / 2),
        ]
      },
      (u, v) => new Color(print(u, v)),
    ).applyMatrix4(matrix),
  )
}

/** A stuffed seat or back: a box whose middle swells past its seams. */
function cushion(size: Point, position: Point, color: string, lean = 0): BufferGeometry {
  const shape = box(size, [0, 0, 0], color, 0.06)
  const vertices = shape.getAttribute('position')
  const [width, height, depth] = size
  const flat = height < depth ? 1 : 2
  for (let index = 0; index < vertices.count; index += 1) {
    const x = vertices.getX(index) / (width / 2)
    const other =
      flat === 1 ? vertices.getZ(index) / (depth / 2) : vertices.getY(index) / (height / 2)
    const swell = 1 + 0.35 * Math.max(0, 1 - x * x) * Math.max(0, 1 - other * other)
    vertices.setComponent(index, flat, vertices.getComponent(index, flat) * swell)
  }
  // welded first, so that the new normals run smoothly across the faces
  shape.deleteAttribute('normal')
  shape.deleteAttribute('uv')
  const welded = mergeVertices(shape)
  welded.computeVertexNormals()
  const stuffed = welded.toNonIndexed()
  const corners = stuffed.getAttribute('position').count
  stuffed.setAttribute('uv', new Float32BufferAttribute(new Float32Array(corners * 2), 2))
  return stuffed.rotateX(lean).translate(...position)
}

/** A throw folded over the arm at `side`, hanging down the outside. */
function blanket(side: number, ground: string, stripe: string): BufferGeometry {
  const radius = 0.138
  // from the seat, over the top of the arm and down its outer face
  const across = (t: number): [number, number] => {
    if (t < 0.55) {
      const angle = Math.PI * (1 - t / 0.55)
      return [0.93 + Math.cos(angle) * radius, 0.6 + Math.sin(angle) * radius]
    }
    return [0.93 + radius, MathUtils.lerp(0.6, 0.22, (t - 0.55) / 0.45)]
  }
  return surface(
    30,
    16,
    (u, v) => {
      // u keeps running to the right on both arms, so the cloth always faces out
      const t = side > 0 ? u : 1 - u
      const [x, y] = across(t)
      const ripple = Math.sin(v * Math.PI * 5) * 0.008 * t
      return [side * (x + ripple), y + Math.sin(v * Math.PI * 3 + 1) * 0.006, -0.08 + v * 0.34]
    },
    (_u, v) => new Color(Math.floor(v * 7) % 3 === 1 ? stripe : ground),
  )
}

export interface SofaStyle {
  cloth: string
  seat: string
  wood: string
}

/** What is left lying on each sofa, so that no two look furnished by the same hand. */
const DRESSINGS = {
  left: () => [
    ...pillow(
      [0.4, 0.38, 0.15],
      striped('#e2b84f', '#f1e4c3'),
      [-0.58, 0.7, 0.03],
      [-0.3, 0.38, 0.1],
    ),
    ...pillow([0.31, 0.3, 0.12], plain('#2f6f5e'), [-0.3, 0.65, 0.12], [-0.42, 0.1, -0.16]),
    ...pillow(
      [0.37, 0.36, 0.14],
      framed('#4f6a93', '#e9e3d3'),
      [0.62, 0.69, 0.04],
      [-0.28, -0.42, -0.07],
    ),
    blanket(1, '#e9ddc0', '#b5623f'),
  ],
  right: () => [
    ...pillow(
      [0.38, 0.37, 0.15],
      framed('#d9774f', '#f3e3c8'),
      [0.55, 0.7, 0.04],
      [-0.3, -0.35, 0.22],
    ),
    // one left flat on the seat
    ...pillow(
      [0.36, 0.35, 0.13],
      striped('#e9ddc0', '#8c3b3b'),
      [-0.28, 0.575, 0.14],
      [-Math.PI / 2 + 0.09, 0.5, 0],
    ),
  ],
}

export type SofaDressing = keyof typeof DRESSINGS

/** A two-seat sofa facing +z, with rolled arms and whatever was left on it. */
export function sofaParts(
  { cloth, seat, wood }: SofaStyle,
  dressing: SofaDressing,
): BufferGeometry[] {
  const piping = shade(cloth, 1.3)
  const under = shade(cloth, 0.88)
  return [
    box([1.96, 0.24, 0.78], [0, 0.24, 0], under, 0.05),
    box([1.96, 0.6, 0.2], [0, 0.66, -0.3], cloth, 0.09),
    ...[-0.4, 0.4].flatMap((x) => [
      cushion([0.77, 0.14, 0.56], [x, 0.43, 0.09], seat),
      cushion([0.77, 0.42, 0.14], [x, 0.71, -0.15], cloth, -0.16),
    ]),
    ...[-1, 1].flatMap((side) => [
      box([0.2, 0.42, 0.8], [side * 0.91, 0.37, 0], cloth, 0.07),
      limb([side * 0.93, 0.6, -0.36], [side * 0.93, 0.6, 0.33], 0.12, cloth),
      limb([side * 0.93, 0.6, 0.42], [side * 0.93, 0.6, 0.43], 0.08, piping),
      ...[-0.32, 0.32].map((z) =>
        rod([side * 0.86, 0.13, z], [side * 0.88, 0, z * 1.05], 0.045, 0.025, wood),
      ),
    ]),
    rod([-0.95, 0.35, 0.392], [0.95, 0.35, 0.392], 0.008, 0.008, piping),
    ...DRESSINGS[dressing](),
  ]
}
