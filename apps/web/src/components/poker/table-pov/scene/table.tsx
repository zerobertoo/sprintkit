import { useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import { DoubleSide, Shape } from 'three'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { tableSizeFor } from '../../../../lib/table-pov/seating.ts'
import { TABLE3D_THEME, table3dColorsFor } from '../../../../lib/table3d/theme-colors.ts'
import { feltTexture, woodTexture } from './textures.ts'

const RAIL_WIDTH = 0.17
// Kept stable, or every room update would rebuild the extrusion.
const RAIL_EXTRUSION = {
  depth: 0.15,
  bevelEnabled: true,
  bevelSize: 0.045,
  bevelThickness: 0.045,
  bevelSegments: 4,
  curveSegments: 96,
}

function oval(radiusX: number, radiusZ: number): Shape {
  const shape = new Shape()
  shape.absellipse(0, 0, radiusX, radiusZ, 0, Math.PI * 2, false, 0)
  return shape
}

export function PovTable({
  count,
  dark,
  brand,
  consensus,
}: {
  count: number
  dark: boolean
  brand: string
  consensus: boolean
}) {
  const invalidate = useThree((state) => state.invalidate)
  const { rx, rz } = tableSizeFor(count)
  const colors = table3dColorsFor(dark ? TABLE3D_THEME.dark : TABLE3D_THEME.light)
  const rail = useMemo(() => {
    const outer = oval(rx + RAIL_WIDTH, rz + RAIL_WIDTH)
    outer.holes.push(oval(rx, rz))
    return outer
  }, [rx, rz])
  const ring = useMemo(() => {
    const outer = oval(rx + 0.1, rz + 0.1)
    outer.holes.push(oval(rx + 0.07, rz + 0.07))
    return outer
  }, [rx, rz])
  const wood = woodTexture(colors.rail, 0.7)

  return (
    <group>
      <group position={[0, TABLE_HEIGHT, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh scale={[rx, rz, 1]} receiveShadow>
          <circleGeometry args={[1, 96]} />
          <meshStandardMaterial
            map={feltTexture(colors.felt, brand, dark, invalidate)}
            roughness={0.97}
          />
        </mesh>
        <mesh position={[0, 0, -0.12]} receiveShadow>
          <extrudeGeometry args={[rail, RAIL_EXTRUSION]} />
          <meshStandardMaterial map={wood} roughness={0.4} />
        </mesh>
        {/* brass inlay between the felt and the rail */}
        <mesh position={[0, 0, 0.004]} scale={[rx - 0.015, rz - 0.015, 1]}>
          <ringGeometry args={[0.985, 1, 128]} />
          <meshStandardMaterial color="#c49a3f" metalness={0.35} roughness={0.4} />
        </mesh>
        {consensus && (
          // Just over the rail, and unlit, so it reads as light in both themes.
          <mesh position={[0, 0, 0.078]}>
            <shapeGeometry args={[ring, 96]} />
            <meshBasicMaterial color={colors.primary} toneMapped={false} />
          </mesh>
        )}
        <mesh position={[0, 0, -0.14]} scale={[rx + 0.05, rz + 0.05, 1]}>
          <circleGeometry args={[1, 96]} />
          <meshStandardMaterial map={wood} roughness={0.6} side={DoubleSide} />
        </mesh>
      </group>
      <mesh position={[0, TABLE_HEIGHT / 2 - 0.08, 0]} castShadow>
        <cylinderGeometry args={[rz * 0.18, rz * 0.3, TABLE_HEIGHT - 0.15, 32]} />
        <meshStandardMaterial map={wood} roughness={0.5} />
      </mesh>
    </group>
  )
}
