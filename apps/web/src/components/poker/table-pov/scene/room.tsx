import { useEffect, useMemo } from 'react'
import { BackSide, DoubleSide } from 'three'
import { tableSizeFor } from '../../../../lib/table-pov/seating.ts'
import { CeilingLamp } from './ceiling-lamp.tsx'
import { Decor } from './decor.tsx'
import { type PlantKind, plantGeometry } from './plant-geometry.ts'
import { woodTexture } from './textures.ts'
import { WindowViews } from './window-view.tsx'

const ROOM_HEIGHT = 6.4
const LAMP_HEIGHT = 2.85
const CORNICE = 0.14

function Plant({ position, kind }: { position: [number, number, number]; kind: PlantKind }) {
  const geometry = useMemo(() => plantGeometry(kind), [kind])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh position={position} geometry={geometry} castShadow>
      <meshStandardMaterial vertexColors roughness={0.75} side={DoubleSide} />
    </mesh>
  )
}

export function PovRoom({ count, dark }: { count: number; dark: boolean }) {
  const { rx, rz } = tableSizeFor(count)
  const wall = -(rz + 3.2)
  const halfWidth = rx + 4.5
  const windowX = Math.max(2.3, rx * 0.75)

  return (
    <group>
      {/* Just above the room box, whose bottom face would otherwise fight with it. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[2 * halfWidth, 2 * (rz + 3.2)]} />
        <meshStandardMaterial
          map={woodTexture(dark ? '#5a4330' : '#b48d66', 5, 6)}
          roughness={0.8}
        />
      </mesh>
      <mesh position={[0, ROOM_HEIGHT / 2, 0]}>
        <boxGeometry args={[2 * halfWidth, ROOM_HEIGHT, 2 * (rz + 3.25)]} />
        <meshStandardMaterial color={dark ? '#6b5648' : '#f0e2cc'} roughness={1} side={BackSide} />
      </mesh>
      <mesh position={[0, 0.5, wall - 0.02]}>
        <planeGeometry args={[2 * halfWidth, 1]} />
        <meshStandardMaterial color={dark ? '#4a3325' : '#9a7450'} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.5, 0.02 - wall]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2 * halfWidth, 1]} />
        <meshStandardMaterial color={dark ? '#4a3325' : '#9a7450'} roughness={0.7} />
      </mesh>
      <Decor rx={rx} rz={rz} wall={wall} halfWidth={halfWidth} windowX={windowX} dark={dark} />
      <WindowViews windowX={windowX} wall={wall} dark={dark} />
      {/* lit from below only by the floor colour, the ceiling of the box would look like mud */}
      <mesh position={[0, ROOM_HEIGHT - 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2 * halfWidth, 2 * (rz + 3.2)]} />
        <meshBasicMaterial color={dark ? '#3d2f25' : '#d9ccb2'} toneMapped={false} />
      </mesh>
      <Plant kind="broad" position={[-rx - 1.2, 0, -rz - 1.6]} />
      <Plant kind="broad" position={[rx + 1.2, 0, -rz - 1.6]} />
      <Plant kind="upright" position={[0.6 - halfWidth, 0, -wall - 0.7]} />
      <Plant kind="upright" position={[halfWidth - 0.6, 0, -wall - 0.7]} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[0, ROOM_HEIGHT - CORNICE / 2, side * (rz + 3.2 - CORNICE / 2)]}>
            <boxGeometry args={[2 * halfWidth, CORNICE, CORNICE]} />
            <meshStandardMaterial color={dark ? '#4a3325' : '#9a7450'} roughness={0.7} />
          </mesh>
          <mesh position={[side * (halfWidth - CORNICE / 2), ROOM_HEIGHT - CORNICE / 2, 0]}>
            <boxGeometry args={[CORNICE, CORNICE, 2 * (rz + 3.2)]} />
            <meshStandardMaterial color={dark ? '#4a3325' : '#9a7450'} roughness={0.7} />
          </mesh>
        </group>
      ))}
      <CeilingLamp
        position={[0, LAMP_HEIGHT, -rz * 0.15]}
        dropFromCeiling={ROOM_HEIGHT - LAMP_HEIGHT}
        dark={dark}
      />
    </group>
  )
}
