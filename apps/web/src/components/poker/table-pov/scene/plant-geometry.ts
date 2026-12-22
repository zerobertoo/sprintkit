import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  QuadraticBezierCurve3,
  TubeGeometry,
  Vector3,
} from 'three'
import { merged, painted, placed } from './geometry-parts.ts'

const LEAF_GREENS = ['#3f7a4c', '#55925c', '#4a8654', '#649e62']
const STEM_COUNT = 13

/** A leaf along +z, folded at the midrib and drooping toward its pointed tip. */
function leafGeometry(length: number, width: number): BufferGeometry {
  const along = 12
  const across = 6
  const positions: number[] = []
  const indices: number[] = []
  for (let row = 0; row <= along; row += 1) {
    const t = row / along
    const outline = Math.sin(Math.PI * Math.min(0.985, t * 0.9 + 0.06)) * (1 - t * t * 0.35)
    const half = t > 0.999 ? 0 : width * outline
    const pinch = t > 0.96 ? (1 - t) * 25 : 1
    for (let column = 0; column <= across; column += 1) {
      const s = column / across - 0.5
      const y = Math.abs(s) * half * 0.7 - t * t * length * 0.28
      positions.push(s * 2 * half * pinch, y, t * length)
    }
  }
  for (let row = 0; row < along; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const here = row * (across + 1) + column
      const next = here + across + 1
      indices.push(here, next, here + 1, here + 1, next, next + 1)
    }
  }
  const leaf = new BufferGeometry()
  leaf.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  // unused, but merging needs the same attributes on every part
  leaf.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2))
  leaf.setIndex(indices)
  leaf.computeVertexNormals()
  return leaf
}

function stemParts(stem: number): BufferGeometry[] {
  const angle = stem * 2.4
  const tier = stem / (STEM_COUNT - 1)
  const reach = 0.34 - tier * 0.27
  const height = 0.82 + tier * 0.82
  const base = new Vector3(Math.cos(angle) * 0.07, 0.52, Math.sin(angle) * 0.07)
  const tip = new Vector3(Math.cos(angle) * reach, height, Math.sin(angle) * reach)
  const bend = new Vector3(base.x * 1.3, height * 0.92, base.z * 1.3)
  const leaf = leafGeometry(0.36 + (1 - tier) * 0.08, 0.12)
  leaf
    .rotateX(0.05 - tier * 0.9)
    .rotateY(Math.PI / 2 - angle)
    .translate(tip.x, tip.y, tip.z)
  return [
    painted(new TubeGeometry(new QuadraticBezierCurve3(base, bend, tip), 14, 0.014, 7), '#5c7a3c'),
    painted(leaf, LEAF_GREENS[stem % LEAF_GREENS.length] ?? '#3f7a4c'),
  ]
}

/** A potted plant standing on the floor, drawn in one call. */
export function plantGeometry(): BufferGeometry {
  return merged([
    painted(new CylinderGeometry(0.27, 0.19, 0.46, 32), '#b0674a', placed([0, 0.23, 0])),
    painted(new CylinderGeometry(0.3, 0.29, 0.09, 32), '#bd7656', placed([0, 0.49, 0])),
    painted(new CylinderGeometry(0.25, 0.25, 0.02, 32), '#3b2a1e', placed([0, 0.536, 0])),
    ...Array.from({ length: STEM_COUNT }, (_unused, stem) => stemParts(stem)).flat(),
  ])
}
