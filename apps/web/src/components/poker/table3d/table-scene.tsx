import { useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo } from 'react'
import { type PerspectiveCamera, Shape } from 'three'
import { cardPaletteFor } from '../../../lib/table3d/card-textures.ts'
import {
  TABLE3D_FELT,
  TABLE3D_FELT_THICKNESS,
  TABLE3D_RAIL_BEVEL,
  TABLE3D_RAIL_HEIGHT,
  TABLE3D_RAIL_WIDTH,
  type Table3dCamera,
} from '../../../lib/table3d/table-layout.ts'
import { TABLE3D_THEME, table3dColorsFor } from '../../../lib/table3d/theme-colors.ts'
import { useThemeStore } from '../../../stores/theme-store.ts'
import { SeatCard3d, type SeatCard3dProps } from './seat-card-3d.tsx'
import { useCardTextures } from './use-card-textures.ts'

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

export type Table3dSeatCard = Omit<
  SeatCard3dProps,
  'width' | 'seatCount' | 'calm' | 'textures' | 'outlineColor' | 'onAnimatingFrame'
> & { id: string }

export interface TableSceneProps {
  camera: Table3dCamera
  cards: readonly Table3dSeatCard[]
  cardWidth: number
  calm: boolean
  deckValues: readonly string[]
  onAnimatingFrame: () => void
}

export function TableScene({
  camera,
  cards,
  cardWidth,
  calm,
  deckValues,
  onAnimatingFrame,
}: TableSceneProps) {
  useCameraPose(camera)
  const dark = useThemeStore((state) => state.dark)
  const textures = useCardTextures(dark, deckValues)
  const outlineColor = cardPaletteFor(dark).outline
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
        <mesh position={[0, 0, -TABLE3D_FELT_THICKNESS]}>
          <extrudeGeometry
            args={[feltShape, { depth: TABLE3D_FELT_THICKNESS, bevelEnabled: false }]}
          />
          <meshStandardMaterial color={colors.felt} roughness={0.95} metalness={0} />
        </mesh>
        <mesh position={[0, 0, -TABLE3D_FELT_THICKNESS]}>
          <extrudeGeometry
            args={[
              rail,
              {
                depth: TABLE3D_RAIL_HEIGHT,
                bevelEnabled: true,
                bevelSize: TABLE3D_RAIL_BEVEL,
                bevelThickness: TABLE3D_RAIL_BEVEL,
                bevelSegments: 3,
                curveSegments: 32,
              },
            ]}
          />
          <meshStandardMaterial color={colors.rail} roughness={0.6} metalness={0} />
        </mesh>
      </group>
      {cards.map(({ id, ...card }) => (
        <SeatCard3d
          key={id}
          {...card}
          width={cardWidth}
          seatCount={cards.length}
          calm={calm}
          textures={textures}
          outlineColor={outlineColor}
          onAnimatingFrame={onAnimatingFrame}
        />
      ))}
    </>
  )
}
