import { useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo } from 'react'
import { type PerspectiveCamera, Shape } from 'three'
import {
  TABLE3D_FELT,
  TABLE3D_RAIL_WIDTH,
  type Table3dCamera,
} from '../../../lib/table3d/table-layout.ts'
import { TABLE3D_THEME, table3dColorsFor } from '../../../lib/table3d/theme-colors.ts'
import { useThemeStore } from '../../../stores/theme-store.ts'

const FELT_THICKNESS = 0.12
const RAIL_HEIGHT = 0.22
const RAIL_BEVEL = 0.08
// Physically based lights: together they come to about pi, so the felt shows its token colour at the
// centre. The lamp hangs over the table without falloff, so only its angle dims the edges, as the 2D
// felt's radial gradient does.
const AMBIENT_INTENSITY = 1.4
const LAMP_INTENSITY = 1.9
const LAMP_HEIGHT = 6

// The stadium outline in the x/y plane; the meshes lie it down on the table with a -90 degree turn.
function stadiumShape(halfWidth: number, halfDepth: number): Shape {
  const endCenter = halfWidth - halfDepth
  const shape = new Shape()
  shape.moveTo(-endCenter, -halfDepth)
  shape.lineTo(endCenter, -halfDepth)
  shape.absarc(endCenter, 0, halfDepth, -Math.PI / 2, Math.PI / 2, false)
  shape.lineTo(-endCenter, halfDepth)
  shape.absarc(-endCenter, 0, halfDepth, Math.PI / 2, (Math.PI * 3) / 2, false)
  return shape
}

function railShape(): Shape {
  const { halfWidth, halfDepth } = TABLE3D_FELT
  const rail = stadiumShape(halfWidth + TABLE3D_RAIL_WIDTH, halfDepth + TABLE3D_RAIL_WIDTH)
  rail.holes.push(stadiumShape(halfWidth, halfDepth))
  return rail
}

function useCameraPose(pose: Table3dCamera) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const invalidate = useThree((state) => state.invalidate)
  useLayoutEffect(() => {
    camera.fov = pose.fovDegrees
    camera.near = pose.near
    camera.far = pose.far
    camera.position.set(pose.position.x, pose.position.y, pose.position.z)
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, pose, invalidate])
}

export function TableScene({ camera }: { camera: Table3dCamera }) {
  useCameraPose(camera)
  const dark = useThemeStore((state) => state.dark)
  const colors = table3dColorsFor(dark ? TABLE3D_THEME.dark : TABLE3D_THEME.light)
  const feltShape = useMemo(() => stadiumShape(TABLE3D_FELT.halfWidth, TABLE3D_FELT.halfDepth), [])
  const rail = useMemo(railShape, [])

  return (
    <>
      <ambientLight intensity={AMBIENT_INTENSITY * colors.light} />
      <pointLight
        position={[0, LAMP_HEIGHT, 0.5]}
        decay={0}
        intensity={LAMP_INTENSITY * colors.light}
      />
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh position={[0, 0, -FELT_THICKNESS]}>
          <extrudeGeometry args={[feltShape, { depth: FELT_THICKNESS, bevelEnabled: false }]} />
          <meshStandardMaterial color={colors.felt} roughness={0.95} metalness={0} />
        </mesh>
        <mesh position={[0, 0, -FELT_THICKNESS]}>
          <extrudeGeometry
            args={[
              rail,
              {
                depth: RAIL_HEIGHT,
                bevelEnabled: true,
                bevelSize: RAIL_BEVEL,
                bevelThickness: RAIL_BEVEL,
                bevelSegments: 3,
                curveSegments: 32,
              },
            ]}
          />
          <meshStandardMaterial color={colors.rail} roughness={0.6} metalness={0} />
        </mesh>
      </group>
    </>
  )
}
