import {
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  PlaneGeometry,
  SphereGeometry,
} from 'three'
import { createGpuCache } from '../../../../lib/table-pov/gpu-cache.ts'
import { merged, painted, placed } from './geometry-parts.ts'

const CONFETTI_COLORS = ['#2f6f5e', '#d9a23b', '#8fd1b4', '#f2b79b', '#c65d4a']
const CONFETTI_PIECES = 40

const geometries = createGpuCache<BufferGeometry>()

function triangles(points: number[][], color: string): BufferGeometry {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points.flat(), 3))
  geometry.computeVertexNormals()
  return painted(geometry, color)
}

// A folded dart, nose along +z so lookAt points it where it flies.
function paperPlane(): BufferGeometry {
  const nose = [0, 0, 0.17]
  const keel = [0, -0.035, -0.12]
  const spine = [0, 0, -0.12]
  const wing = (side: number) => [side * 0.12, 0.075, -0.13]
  return merged([
    triangles([nose, wing(-1), spine, nose, spine, wing(1)], '#fffdf6'),
    // The keel is darker, so the white wings still read against a bright window.
    triangles([nose, spine, keel], '#2f6f5e'),
  ])
}

function paperBall(): BufferGeometry {
  const ball = new IcosahedronGeometry(0.075, 1)
  const position = ball.getAttribute('position')
  // Crumpled: each corner sits at its own distance, the same for the faces that share it.
  for (let vertex = 0; vertex < position.count; vertex += 1) {
    const [x, y, z] = [position.getX(vertex), position.getY(vertex), position.getZ(vertex)]
    const dent = 1 + 0.18 * Math.sin(x * 190 + y * 130 + z * 170)
    position.setXYZ(vertex, x * dent, y * dent, z * dent)
  }
  ball.computeVertexNormals()
  return painted(ball, '#efe9da')
}

function tomato(): BufferGeometry {
  return merged([
    painted(new SphereGeometry(0.08, 18, 14), '#c8402f', placed([0, 0, 0], [1, 0.86, 1])),
    painted(new CylinderGeometry(0.008, 0.012, 0.035, 8), '#3f6b34', placed([0, 0.078, 0])),
  ])
}

function splat(): BufferGeometry {
  const blot = (x: number, z: number, radius: number) =>
    painted(
      new CircleGeometry(radius, 14),
      '#a9332a',
      new Matrix4().makeRotationX(-Math.PI / 2).setPosition(x, 0, z),
    )
  return merged([
    blot(0, 0, 0.12),
    blot(0.12, 0.05, 0.045),
    blot(-0.09, 0.1, 0.035),
    blot(-0.11, -0.07, 0.055),
    blot(0.05, -0.13, 0.03),
    blot(0.17, -0.06, 0.02),
  ])
}

// Scattered on a ball by the golden angle, so it looks the same every time and spreads evenly.
function confetti(): BufferGeometry {
  return merged(
    Array.from({ length: CONFETTI_PIECES }, (_unused, index) => {
      const height = 1 - (2 * (index + 0.5)) / CONFETTI_PIECES
      const ring = Math.sqrt(1 - height * height)
      const turn = index * 2.39996
      const reach = 0.05 + 0.04 * ((index * 7) % 5)
      return painted(
        new PlaneGeometry(0.03, 0.018),
        CONFETTI_COLORS[index % CONFETTI_COLORS.length] as string,
        new Matrix4()
          .makeRotationY(turn)
          .multiply(new Matrix4().makeRotationX(index * 1.3))
          .setPosition(
            Math.cos(turn) * ring * reach,
            height * reach,
            Math.sin(turn) * ring * reach,
          ),
      )
    }),
  )
}

const BUILDERS = {
  'paper-plane': paperPlane,
  'paper-ball': paperBall,
  tomato,
  confetti,
  splat,
} as const

export function throwItemGeometry(item: keyof typeof BUILDERS): BufferGeometry {
  return geometries.get(item, BUILDERS[item])
}
