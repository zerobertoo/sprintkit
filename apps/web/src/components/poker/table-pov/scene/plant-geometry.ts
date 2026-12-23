import {
  type BufferGeometry,
  Color,
  CylinderGeometry,
  MathUtils,
  QuadraticBezierCurve3,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { lathed, merged, painted, placed, surface, turned } from './geometry-parts.ts'

export type PlantKind = 'broad' | 'upright'

const LEAF_GREENS = ['#3f7a4c', '#55925c', '#47854f', '#6ba565']
const SOIL_HEIGHT = 0.5

function greenOf(index: number): Color {
  return new Color(LEAF_GREENS[index % LEAF_GREENS.length] ?? '#3f7a4c')
}

/** A wide leaf along +z, cupped at the midrib, with a pale vein and a drooping tip. */
function broadLeaf(length: number, width: number, tone: Color): BufferGeometry {
  const vein = tone.clone().lerp(new Color('#c4d98f'), 0.55)
  return surface(
    8,
    14,
    (u, v) => {
      const s = u - 0.5
      const half = width * Math.sin(Math.PI * Math.min(0.999, v * 0.88 + 0.07)) * (1 - v ** 4)
      const y = Math.abs(s) * half * 0.9 - v * v * length * 0.34
      // u runs backwards so that the upper side is the front of the surface
      return [-s * 2 * half, y, v * length]
    },
    (u) => {
      const s = Math.abs(u - 0.5) * 2
      return s < 0.1 ? vein : tone.clone().multiplyScalar(1 - s * 0.18)
    },
  )
}

function broadParts(): BufferGeometry[] {
  const count = 17
  return Array.from({ length: count }, (_unused, stem) => {
    const angle = stem * 2.4
    const tier = stem / (count - 1)
    const reach = 0.3 - tier * 0.22 + (stem % 3) * 0.025
    const height = 0.76 + tier * 0.8 + (stem % 2) * 0.05
    const out = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    const base = out.clone().multiplyScalar(0.06).setY(SOIL_HEIGHT)
    const tip = out.clone().multiplyScalar(reach).setY(height)
    const bend = out
      .clone()
      .multiplyScalar(reach * 0.25)
      .setY(height * 0.98)
    const length = 0.34 + (1 - tier) * 0.12
    const leaf = broadLeaf(length, length * 0.34, greenOf(stem))
    leaf
      .rotateX(0.15 - tier * 1.05)
      .rotateY(Math.PI / 2 - angle)
      .translate(tip.x, tip.y, tip.z)
    return [
      painted(
        new TubeGeometry(new QuadraticBezierCurve3(base, bend, tip), 14, 0.011, 6),
        '#5c7a3c',
      ),
      leaf,
    ]
  }).flat()
}

/** Stiff pointed blades with yellow edges, standing straight out of the soil. */
function uprightParts(): BufferGeometry[] {
  const count = 15
  return Array.from({ length: count }, (_unused, blade) => {
    const angle = blade * 2.4
    const inner = blade / (count - 1)
    const height = 0.42 + inner * 0.55 + (blade % 3) * 0.05
    const radius = 0.17 * (1 - inner) + 0.02
    const lean = (1 - inner) * 0.2
    const tone = greenOf(blade).multiplyScalar(0.85)
    const edge = new Color('#c9c35a')
    const geometry = surface(
      6,
      16,
      (u, v) => {
        // v grows downwards, so the blade starts at its tip
        const up = 1 - v
        const half = 0.06 * Math.sin(Math.PI * Math.min(0.97, up * 0.8 + 0.18))
        const s = (u - 0.5) * 2
        const twist = up * 0.9 * (blade % 2 ? 1 : -1)
        return [
          s * half * Math.cos(twist),
          up * height,
          s * half * Math.sin(twist) + Math.abs(s) * 0.02 + up * up * lean,
        ]
      },
      (u, v) => {
        if (Math.abs(u - 0.5) > 0.3) return edge
        return tone.clone().multiplyScalar(Math.sin(v * 38 + blade) > 0.4 ? 0.72 : 1)
      },
    )
    geometry
      .rotateY(Math.PI / 2 - angle)
      .translate(Math.cos(angle) * radius, SOIL_HEIGHT, Math.sin(angle) * radius)
    return geometry
  })
}

function potParts(): BufferGeometry[] {
  return [
    lathed(
      [
        [0, 0],
        [0.24, 0],
        [0.27, 0.025],
        [0.25, 0.04],
        [0, 0.04],
      ],
      '#8f523a',
      [0, 0, 0],
    ),
    lathed(
      [
        [0, 0.03],
        [0.18, 0.03],
        [0.215, 0.1],
        [0.275, 0.42],
        [0.305, 0.43],
        [0.312, 0.53],
        [0.29, 0.545],
        [0.255, 0.535],
        [0.245, 0.48],
      ],
      '#b96e4e',
      [0, 0, 0],
    ),
    painted(
      new TorusGeometry(0.253, 0.012, 8, 40),
      '#efe2c6',
      turned([0, 0.3, 0], new Vector3(1, 0, 0), MathUtils.degToRad(90)),
    ),
    painted(new CylinderGeometry(0.25, 0.25, 0.02, 32), '#3b2a1e', placed([0, SOIL_HEIGHT, 0])),
  ]
}

const FOLIAGE: Record<PlantKind, () => BufferGeometry[]> = {
  broad: broadParts,
  upright: uprightParts,
}

/** A potted plant standing on the floor, drawn in one call. */
export function plantGeometry(kind: PlantKind): BufferGeometry {
  return merged([...potParts(), ...FOLIAGE[kind]()])
}
