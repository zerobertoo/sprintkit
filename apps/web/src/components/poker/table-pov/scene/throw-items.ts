import {
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  SphereGeometry,
  Vector3,
} from 'three'
import {
  CONFETTI_PIECES,
  type ConfettiSurface,
  confettiPieceAt,
  landingHeight,
} from '../../../../lib/table-pov/confetti-motion.ts'
import { createGpuCache } from '../../../../lib/table-pov/gpu-cache.ts'
import type { Vector } from '../../../../lib/table-pov/throw-motion.ts'
import { merged, painted, placed } from './geometry-parts.ts'

const CONFETTI_COLORS = ['#2f6f5e', '#d9a23b', '#8fd1b4', '#f2b79b', '#c65d4a']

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
  const spine = [0, 0, -0.12]
  const keel = [0, -0.045, -0.11]
  const crease = (side: number) => [side * 0.035, 0.014, -0.125]
  const tip = (side: number) => [side * 0.105, 0.022, -0.125]
  return merged([
    // Two tones a wing, so the folds still show when it lies still under flat light.
    triangles([nose, tip(-1), crease(-1), nose, crease(1), tip(1)], '#fffdf6'),
    triangles([nose, crease(-1), spine, nose, spine, crease(1)], '#ddd3bc'),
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

// A wad of coloured paper, which bursts into the pieces on arrival.
function confetti(): BufferGeometry {
  const ball = new IcosahedronGeometry(0.075, 1)
  const faces = ball.getAttribute('position').count / 3
  const colors = new Float32Array(faces * 9)
  for (let face = 0; face < faces; face += 1) {
    const { r, g, b } = new Color(CONFETTI_COLORS[(face * 3) % CONFETTI_COLORS.length])
    colors.set([r, g, b, r, g, b, r, g, b], face * 9)
  }
  ball.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return ball
}

const PIECE_CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, -1],
  [1, 1],
  [-1, 1],
] as const
const PIECE_HALF = { width: 0.03, height: 0.018 } as const

const piece = new Euler()
const corner = new Vector3()

/** All the pieces of one burst as a single mesh, whose corners are moved every frame. */
export function confettiCloudGeometry(): BufferGeometry {
  const corners = CONFETTI_PIECES * PIECE_CORNERS.length
  const colors = new Float32Array(corners * 3)
  for (let index = 0; index < corners; index += 1) {
    const paper = Math.floor(index / PIECE_CORNERS.length)
    const { r, g, b } = new Color(CONFETTI_COLORS[paper % CONFETTI_COLORS.length])
    colors.set([r, g, b], index * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(corners * 3, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(corners * 3, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

interface ConfettiMemory {
  height: number
  // Where it came to rest, from the burst.
  rest: Vector | null
}

/** Poses the cloud `seconds` after it burst at `origin`; a piece stays on whatever it lands on. */
export function poseConfettiCloud(
  geometry: BufferGeometry,
  seconds: number,
  origin: Vector,
  surfaces: readonly ConfettiSurface[],
  towards?: readonly [number, number],
): void {
  const positions = geometry.getAttribute('position')
  const normals = geometry.getAttribute('normal')
  geometry.userData.pieces ??= Array.from({ length: CONFETTI_PIECES }, () => ({
    height: 0,
    rest: null,
  }))
  const memory = geometry.userData.pieces as ConfettiMemory[]
  for (const [index, state] of memory.entries()) {
    const { offset, turn } = confettiPieceAt(index, seconds, towards)
    let at = state.rest
    if (!at) {
      const height = origin[1] + offset[1]
      const landed = landingHeight(
        origin[1] + state.height,
        height,
        origin[0] + offset[0],
        origin[2] + offset[2],
        surfaces,
      )
      state.height = offset[1]
      at = offset
      if (landed !== null) {
        // Just above it, so the paper does not flicker through.
        state.rest = [offset[0], landed + 0.008 - origin[1], offset[2]]
        at = state.rest
      }
    }
    if (state.rest) piece.set(-Math.PI / 2, 0, index)
    else piece.set(...turn)
    for (const [cornerIndex, [across, up]] of PIECE_CORNERS.entries()) {
      const vertex = index * PIECE_CORNERS.length + cornerIndex
      corner.set(across * PIECE_HALF.width, up * PIECE_HALF.height, 0).applyEuler(piece)
      positions.setXYZ(vertex, corner.x + at[0], corner.y + at[1], corner.z + at[2])
      corner.set(0, 0, 1).applyEuler(piece)
      normals.setXYZ(vertex, corner.x, corner.y, corner.z)
    }
  }
  positions.needsUpdate = true
  normals.needsUpdate = true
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
