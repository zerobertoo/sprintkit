import { useMemo } from 'react'
import { DoubleSide, Shape } from 'three'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { tableSizeFor } from '../../../../lib/table-pov/seating.ts'
import { TABLE3D_THEME, table3dColorsFor } from '../../../../lib/table3d/theme-colors.ts'
import { feltTexture, woodTexture } from './textures.ts'

const RAIL_WIDTH = 0.17

function oval(radiusX: number, radiusZ: number): Shape {
  const shape = new Shape()
  shape.absellipse(0, 0, radiusX, radiusZ, 0, Math.PI * 2, false, 0)
  return shape
}

export function PovTable({ count, dark, brand }: { count: number; dark: boolean; brand: string }) {
  const { rx, rz } = tableSizeFor(count)
  const colors = table3dColorsFor(dark ? TABLE3D_THEME.dark : TABLE3D_THEME.light)
  const rail = useMemo(() => {
    const outer = oval(rx + RAIL_WIDTH, rz + RAIL_WIDTH)
    outer.holes.push(oval(rx, rz))
    return outer
  }, [rx, rz])
  const wood = woodTexture(colors.rail, 0.7)

  return (
    <group>
      <group position={[0, TABLE_HEIGHT, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh scale={[rx, rz, 1]} receiveShadow>
          <circleGeometry args={[1, 96]} />
          <meshStandardMaterial map={feltTexture(colors.felt, brand, dark)} roughness={0.97} />
        </mesh>
        <mesh position={[0, 0, -0.12]} receiveShadow>
          <extrudeGeometry
            args={[
              rail,
              {
                depth: 0.15,
                bevelEnabled: true,
                bevelSize: 0.045,
                bevelThickness: 0.045,
                bevelSegments: 4,
                curveSegments: 96,
              },
            ]}
          />
          <meshStandardMaterial map={wood} roughness={0.4} />
        </mesh>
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
