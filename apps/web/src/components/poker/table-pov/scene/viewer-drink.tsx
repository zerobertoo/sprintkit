import { useThree } from '@react-three/fiber'
import type { DrinkKind } from '@sprintkit/shared'
import { type BufferGeometry, DoubleSide } from 'three'
import { createGpuCache } from '../../../../lib/table-pov/gpu-cache.ts'
import { viewerDrinkSpot } from '../../../../lib/table-pov/viewer-drink-spot.ts'
import { drinkParts } from './drink-geometry.ts'
import { merged } from './geometry-parts.ts'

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
  const shape = geometries.get(`${drink}:${dark}`, () =>
    merged(drinkParts(drink, [0, 0, 0], dark ? '#c9c2b0' : '#f1ede1')),
  )
  return (
    <mesh geometry={shape} position={viewerDrinkSpot(count, aspect)} castShadow>
      <meshStandardMaterial vertexColors roughness={0.8} side={DoubleSide} />
    </mesh>
  )
}
