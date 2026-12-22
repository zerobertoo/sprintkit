import { useEffect, useMemo } from 'react'
import { type BufferGeometry, CylinderGeometry, SphereGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { merged, type Point, painted, placed, rod } from './geometry-parts.ts'
import { boardTexture, posterTexture } from './textures.ts'

const BRASS = '#c49a3f'
const BOARD_Z = -0.9
const POSTERS = [
  { z: -1.55, sky: '#f2d9b8', hill: '#2f6f5e', sun: '#e2784a' },
  { z: -0.25, sky: '#b9d8e8', hill: '#4f6a93', sun: '#f6d86b' },
] as const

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

function skirtingParts({ wall, halfWidth, dark }: DecorProps): BufferGeometry[] {
  const trim = dark ? '#b7ad99' : '#e9e3d3'
  // skirting and chair rail on the back and side walls
  return [
    [0.06, 0.12],
    [1.02, 0.05],
  ].flatMap(([y = 0, height = 0]) => [
    box([2 * halfWidth, height, 0.035], [0, y, wall + 0.02], trim),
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
    ...[-0.69, 0.69].map((x) => box([0.06, 1.3, 0.28], [x, 1.73, wall + 0.14], wood, 0.015)),
    box([1.5, 0.07, 0.3], [0, 2.39, wall + 0.15], wood, 0.02),
    box([1.4, 1.3, 0.02], [0, 1.72, wall + 0.012], '#5a3d29'),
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

function frameParts({ rz, halfWidth, dark }: DecorProps): BufferGeometry[] {
  const wood = dark ? '#6b4a32' : '#80583a'
  return [
    box([0.05, 1.52, 2.52], [-halfWidth + 0.03, 1.85, BOARD_Z], wood),
    ...POSTERS.map(({ z }) => box([0.04, 1.06, 0.86], [halfWidth - 0.025, 1.9, z], wood)),
    // the brass cap of the lamp
    painted(new CylinderGeometry(0.07, 0.1, 0.09, 24), BRASS, placed([0, 3.06, -rz * 0.15])),
  ]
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
      {POSTERS.map(({ z, sky, hill, sun }) => (
        <mesh key={z} position={[halfWidth - 0.05, 1.9, z]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[0.76, 0.96]} />
          <meshStandardMaterial map={posterTexture(sky, hill, sun)} roughness={0.6} />
        </mesh>
      ))}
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
