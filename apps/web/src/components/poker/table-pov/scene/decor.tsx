import { useEffect, useMemo } from 'react'
import {
  type BufferGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { merged, type Point, painted, placed, rod, turned } from './geometry-parts.ts'
import { boardTexture, posterTexture } from './textures.ts'
import { WallClockHands } from './wall-clock-hands.tsx'

const BRASS = '#c49a3f'
const BOARD_Z = -0.9
const PRINT_HEIGHT = 1.9
// the clock hangs beside the door, low enough to show without looking up
const CLOCK_HEIGHT = 1.9
const clockDepthOf = (rz: number) => rz + 0.1
const doorDepthOf = (rz: number) => rz + 1.1
const WARM = { sky: '#f2d9b8', hill: '#2f6f5e', sun: '#e2784a' } as const
const COOL = { sky: '#b9d8e8', hill: '#4f6a93', sun: '#f6d86b' } as const

export interface DecorProps {
  rx: number
  rz: number
  wall: number
  halfWidth: number
  windowX: number
  dark: boolean
}

function box(size: Point, position: Point, color: string, radius = 0.012): BufferGeometry {
  const rounded = new RoundedBoxGeometry(...size, 3, Math.min(radius, Math.min(...size) / 2.1))
  return painted(rounded, color, placed(position))
}

/** Framed prints, each facing into the room: `yaw` turns it away from the wall it hangs on. */
function printsOf({ rz, wall, halfWidth }: DecorProps) {
  const right = { x: halfWidth, yaw: -Math.PI / 2 }
  const left = { x: -halfWidth, yaw: Math.PI / 2 }
  const back = { z: -wall, yaw: Math.PI }
  return [
    { ...right, z: -1.55, ...WARM },
    { ...right, z: -0.25, ...COOL },
    { ...left, z: rz, ...COOL },
    { ...left, z: rz + 1, ...WARM },
    { ...back, x: -halfWidth * 0.5, ...WARM },
    { ...back, x: halfWidth * 0.5, ...COOL },
  ]
}

function skirtingParts({ wall, halfWidth, dark }: DecorProps): BufferGeometry[] {
  const trim = dark ? '#b7ad99' : '#e9e3d3'
  // skirting and chair rail all around
  return [
    [0.06, 0.12],
    [1.02, 0.05],
  ].flatMap(([y = 0, height = 0]) => [
    ...[-1, 1].map((end) => box([2 * halfWidth, height, 0.035], [0, y, end * (wall + 0.02)], trim)),
    ...[-1, 1].map((side) =>
      box([0.035, height, -2 * wall], [side * (halfWidth - 0.02), y, 0], trim),
    ),
  ])
}

/** The credenza under the shelves and the bookcase frame around them. */
function bookcaseParts({ wall, dark }: DecorProps): BufferGeometry[] {
  const wood = dark ? '#6b4a32' : '#80583a'
  return [
    box([1.56, 0.62, 0.42], [0, 0.4, wall + 0.25], wood, 0.03),
    box([1.66, 0.05, 0.48], [0, 0.735, wall + 0.26], '#a5754b', 0.02),
    ...[-0.37, 0.37].flatMap((x) => [
      box([0.68, 0.46, 0.02], [x, 0.4, wall + 0.47], '#946a46', 0.008),
      painted(
        new SphereGeometry(0.022, 12, 8),
        '#d9b25f',
        placed([x - Math.sign(x) * 0.26, 0.42, wall + 0.49]),
      ),
    ]),
    ...[-0.69, 0.69].map((x) => box([0.06, 1.55, 0.28], [x, 1.85, wall + 0.14], wood, 0.015)),
    box([1.5, 0.07, 0.3], [0, 2.63, wall + 0.15], wood, 0.02),
    box([1.4, 1.55, 0.02], [0, 1.845, wall + 0.012], '#5a3d29'),
  ]
}

/** Sill, rod and a gathered curtain on each side of both windows. */
function windowDressingParts({ wall, windowX, dark }: DecorProps): BufferGeometry[] {
  const trim = dark ? '#b7ad99' : '#e9e3d3'
  const cloth = dark ? '#7b4a48' : '#b8645c'
  return [-1, 1].flatMap((side) => {
    const center = side * windowX
    const folds = [-1.3, 1.3].flatMap((edge) =>
      [0, 1, 2].map((fold) => {
        const depth = wall + 0.11 + (fold % 2) * 0.04
        return rod(
          [center + edge + (fold - 1) * 0.085, 3.04, depth],
          [center + edge + (fold - 1) * 0.1, 1.2, depth],
          0.05,
          0.066,
          cloth,
        )
      }),
    )
    return [
      box([2.55, 0.08, 0.2], [center, 1.14, wall + 0.1], trim, 0.025),
      ...folds,
      rod(
        [center - 1.5, 3.07, wall + 0.14],
        [center + 1.5, 3.07, wall + 0.14],
        0.022,
        0.022,
        BRASS,
      ),
    ]
  })
}

function frameParts(props: DecorProps): BufferGeometry[] {
  const { rz, halfWidth, dark } = props
  const wood = dark ? '#6b4a32' : '#80583a'
  return [
    box([0.05, 1.52, 2.52], [-halfWidth + 0.03, 1.85, BOARD_Z], wood),
    ...printsOf(props).map(({ x, z, yaw }) =>
      painted(
        new RoundedBoxGeometry(0.86, 1.06, 0.04, 3, 0.012),
        wood,
        turned(
          [x + Math.sin(yaw) * 0.025, PRINT_HEIGHT, z + Math.cos(yaw) * 0.025],
          new Vector3(0, 1, 0),
          yaw,
        ),
      ),
    ),
    // the brass cap of the lamp
    painted(new CylinderGeometry(0.07, 0.1, 0.09, 24), BRASS, placed([0, 3.06, -rz * 0.15])),
  ]
}

/** Coffee machine, mugs on a tray and a sugar jar, standing on the sideboard at (x, z). */
function coffeeParts(x: number, z: number, accent: string): BufferGeometry[] {
  const machine = '#33363b'
  const china = '#f1ede1'
  const top = 0.83
  const handle = (at: Point, color: string) =>
    painted(
      new TorusGeometry(0.035, 0.01, 8, 20),
      color,
      turned(at, new Vector3(0, 1, 0), Math.PI / 2),
    )
  const brewer = z - 0.45
  const pot = [x + 0.06, top + 0.15, brewer] as const

  return [
    box([0.34, 0.06, 0.36], [x, top + 0.03, brewer], machine),
    box([0.14, 0.46, 0.36], [x - 0.1, top + 0.27, brewer], machine),
    box([0.36, 0.15, 0.36], [x, top + 0.48, brewer], machine, 0.03),
    painted(new SphereGeometry(0.02, 12, 8), '#d9534f', placed([x + 0.18, top + 0.48, brewer])),
    painted(new CylinderGeometry(0.075, 0.095, 0.18, 24), '#4a2a18', placed([...pot])),
    painted(
      new CylinderGeometry(0.08, 0.08, 0.03, 24),
      accent,
      placed([pot[0], top + 0.255, brewer]),
    ),
    handle([pot[0], pot[1], brewer + 0.1], machine),
    box([0.34, 0.02, 0.56], [x, top + 0.01, z + 0.2], '#a5754b', 0.008),
    ...[china, accent, '#4f6a93'].flatMap((color, index) => {
      const mugZ = z + 0.03 + index * 0.17
      return [
        painted(
          new CylinderGeometry(0.052, 0.046, 0.11, 20),
          color,
          placed([x, top + 0.075, mugZ]),
        ),
        handle([x, top + 0.075, mugZ + 0.058], color),
      ]
    }),
    painted(new CylinderGeometry(0.075, 0.075, 0.14, 24), china, placed([x, top + 0.07, z + 0.66])),
    painted(new SphereGeometry(0.028, 12, 8), accent, placed([x, top + 0.16, z + 0.66])),
  ]
}

/** Water cooler with its upturned bottle, two taps and a dispenser of disposable cups. */
function waterCoolerParts(x: number, z: number): BufferGeometry[] {
  const shell = '#e4e6e8'
  const dark = '#33363b'
  const water = '#7fb6e0'
  const cup = '#f7f7f2'
  const front = x + 0.19

  return [
    box([0.36, 0.98, 0.38], [x, 0.49, z], shell, 0.04),
    box([0.02, 0.3, 0.28], [front - 0.01, 0.74, z], dark, 0.008),
    ...[
      [-0.07, '#4f8fd0'],
      [0.07, '#d9534f'],
    ].map(([offset, color]) =>
      box([0.05, 0.05, 0.05], [front + 0.02, 0.84, z + Number(offset)], String(color)),
    ),
    box([0.09, 0.025, 0.28], [front + 0.03, 0.6, z], dark, 0.008),
    painted(new CylinderGeometry(0.06, 0.06, 0.1, 20), water, placed([x, 1.03, z])),
    painted(new CylinderGeometry(0.16, 0.07, 0.09, 28), water, placed([x, 1.12, z])),
    painted(new CylinderGeometry(0.16, 0.16, 0.34, 28), water, placed([x, 1.33, z])),
    painted(new CylinderGeometry(0.168, 0.168, 0.025, 28), '#5d9bcb', placed([x, 1.33, z])),
    painted(new SphereGeometry(0.16, 28, 10), water, placed([x, 1.5, z], [1, 0.3, 1])),
    // the tube of cups on the side that faces the viewer, the last one poking out
    painted(new CylinderGeometry(0.048, 0.048, 0.34, 20), dark, placed([x + 0.08, 0.8, z - 0.24])),
    painted(new CylinderGeometry(0.042, 0.032, 0.09, 20), cup, placed([x + 0.08, 0.6, z - 0.24])),
    painted(new CylinderGeometry(0.042, 0.032, 0.09, 20), cup, placed([front + 0.03, 0.66, z])),
  ]
}

/** The part of the room behind the viewer that turning the head all the way shows. */
function rearParts({ rz, wall, halfWidth, dark }: DecorProps): BufferGeometry[] {
  const wood = dark ? '#6b4a32' : '#80583a'
  const panel = dark ? '#946a46' : '#a5754b'
  const cloth = dark ? '#7b4a48' : '#b8645c'
  const cushion = dark ? '#8d7458' : '#e7cfa3'
  const back = -wall

  const doorZ = doorDepthOf(rz)
  const door = [
    box([0.06, 2.3, 1.18], [halfWidth - 0.03, 1.15, doorZ], wood),
    box([0.05, 2.18, 1], [halfWidth - 0.06, 1.09, doorZ], panel),
    ...[0.55, 1.6].map((y) => box([0.02, 0.8, 0.7], [halfWidth - 0.09, y, doorZ], wood, 0.008)),
    painted(
      new SphereGeometry(0.045, 16, 12),
      BRASS,
      placed([halfWidth - 0.13, 1.05, doorZ - 0.38]),
    ),
  ]

  const sideX = -halfWidth + 0.28
  const sideZ = rz + 0.35
  const sideboard = [
    box([0.44, 0.6, 1.7], [sideX, 0.48, sideZ], wood, 0.03),
    box([0.5, 0.05, 1.8], [sideX, 0.805, sideZ], panel, 0.02),
    ...[-0.75, 0.75].map((z) => box([0.36, 0.18, 0.08], [sideX, 0.09, sideZ + z], wood)),
    ...[-0.42, 0.42].map((z) => box([0.02, 0.44, 0.76], [sideX + 0.225, 0.48, sideZ + z], panel)),
    ...coffeeParts(sideX, sideZ, cloth),
  ]
  const cooler = waterCoolerParts(-halfWidth + 0.22, rz + 1.7)

  const sofas = [-1, 1].flatMap((side) => {
    const x = side * halfWidth * 0.5
    return [
      box([2, 0.3, 0.8], [x, 0.27, back - 0.45], cloth, 0.08),
      box([2, 0.62, 0.24], [x, 0.68, back - 0.17], cloth, 0.1),
      ...[-0.95, 0.95].map((arm) =>
        box([0.22, 0.34, 0.8], [x + arm, 0.55, back - 0.45], cloth, 0.08),
      ),
      ...[-0.42, 0.42].map((seat) =>
        box([0.8, 0.14, 0.58], [x + seat, 0.47, back - 0.54], cushion, 0.06),
      ),
      ...[-0.8, 0.8].map((foot) => box([0.1, 0.12, 0.6], [x + foot, 0.06, back - 0.42], wood)),
    ]
  })

  const onSideWall = (depth: number) =>
    turned([halfWidth - depth, CLOCK_HEIGHT, clockDepthOf(rz)], new Vector3(0, 0, 1), Math.PI / 2)
  const clock = [
    painted(new CylinderGeometry(0.3, 0.3, 0.07, 40), wood, onSideWall(0.035)),
    painted(new CylinderGeometry(0.25, 0.25, 0.02, 40), '#f1ede1', onSideWall(0.075)),
  ]

  return [...door, ...sideboard, ...cooler, ...sofas, ...clock]
}

/** Furniture and wall pieces, merged into one mesh besides the printed surfaces. */
export function Decor(props: DecorProps) {
  const { rx, rz, wall, halfWidth, windowX, dark } = props
  const solid = useMemo(() => {
    const size = { rx, rz, wall, halfWidth, windowX, dark }
    return merged([
      ...skirtingParts(size),
      ...bookcaseParts(size),
      ...windowDressingParts(size),
      ...frameParts(size),
      ...rearParts(size),
    ])
  }, [rx, rz, wall, halfWidth, windowX, dark])
  useEffect(() => () => solid.dispose(), [solid])

  return (
    <group>
      <mesh geometry={solid}>
        <meshStandardMaterial vertexColors roughness={0.75} />
      </mesh>
      <mesh position={[-halfWidth + 0.065, 1.85, BOARD_Z]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.4, 1.4]} />
        <meshStandardMaterial map={boardTexture()} roughness={0.6} />
      </mesh>
      {printsOf(props).map(({ x, z, yaw, sky, hill, sun }) => (
        <mesh
          key={`${x}:${z}`}
          position={[x + Math.sin(yaw) * 0.05, PRINT_HEIGHT, z + Math.cos(yaw) * 0.05]}
          rotation={[0, yaw, 0]}
        >
          <planeGeometry args={[0.76, 0.96]} />
          <meshStandardMaterial map={posterTexture(sky, hill, sun)} roughness={0.6} />
        </mesh>
      ))}
      <WallClockHands position={[halfWidth - 0.095, CLOCK_HEIGHT, clockDepthOf(rz)]} />
      {/* the border of the rug */}
      <mesh
        position={[0, 0.008, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[rx + 1.5, rz + 1.4, 1]}
      >
        <ringGeometry args={[0.86, 0.9, 96]} />
        <meshStandardMaterial color={dark ? '#8d7458' : '#e7cfa3'} roughness={1} />
      </mesh>
    </group>
  )
}
