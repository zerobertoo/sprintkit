import { useThree } from '@react-three/fiber'
import type { DrinkKind } from '@sprintkit/shared'
import { type BufferGeometry, DoubleSide } from 'three'
import { povFov, TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { createGpuCache } from '../../../../lib/table-pov/gpu-cache.ts'
import { tableSizeFor } from '../../../../lib/table-pov/seating.ts'
import { drinkParts } from './drink-geometry.ts'
import { merged } from './geometry-parts.ts'

// Near the viewer's own edge and right of the hand; a narrow view pulls it toward the middle.
const OFFSET = { maxRight: 0.8, fromEdge: 0.22 } as const
const HALF_WIDTH_SHARE = 0.6
// How far from the camera that edge is.
const EDGE_DISTANCE = 1.45

const geometries = createGpuCache<BufferGeometry>()

export function ViewerDrink({
  count,
  drink,
  dark,
}: {
  count: number
  drink: DrinkKind
  dark: boolean
}) {
  const aspect = useThree((state) => state.size.width / state.size.height)
  if (drink === 'none') return null
  const halfWidth = Math.tan((povFov(count, aspect) * Math.PI) / 360) * aspect * EDGE_DISTANCE
  const right = Math.min(OFFSET.maxRight, halfWidth * HALF_WIDTH_SHARE)
  const shape = geometries.get(`${drink}:${dark}`, () =>
    merged(drinkParts(drink, [0, 0, 0], dark ? '#c9c2b0' : '#f1ede1')),
  )
  return (
    <mesh
      geometry={shape}
      position={[right, TABLE_HEIGHT, tableSizeFor(count).rz - OFFSET.fromEdge]}
      castShadow
    >
      <meshStandardMaterial vertexColors roughness={0.8} side={DoubleSide} />
    </mesh>
  )
}
