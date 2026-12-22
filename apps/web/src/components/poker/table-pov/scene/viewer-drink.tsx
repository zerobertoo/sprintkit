import type { DrinkKind } from '@sprintkit/shared'
import { type BufferGeometry, DoubleSide } from 'three'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { createGpuCache } from '../../../../lib/table-pov/gpu-cache.ts'
import { tableSizeFor } from '../../../../lib/table-pov/seating.ts'
import { drinkParts } from './drink-geometry.ts'
import { merged } from './geometry-parts.ts'

// Beside the viewer's played card, far enough in to show above the hand.
const OFFSET = { right: 0.42, fromEdge: 0.6 } as const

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
  if (drink === 'none') return null
  const shape = geometries.get(`${drink}:${dark}`, () =>
    merged(drinkParts(drink, [0, 0, 0], dark ? '#c9c2b0' : '#f1ede1')),
  )
  return (
    <mesh
      geometry={shape}
      position={[OFFSET.right, TABLE_HEIGHT, tableSizeFor(count).rz - OFFSET.fromEdge]}
      castShadow
    >
      <meshStandardMaterial vertexColors roughness={0.8} side={DoubleSide} />
    </mesh>
  )
}
