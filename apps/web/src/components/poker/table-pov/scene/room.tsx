import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import {
  BackSide,
  Color,
  DoubleSide,
  Euler,
  type InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three'
import { tableSizeFor } from '../../../../lib/table-pov/seating.ts'
import { Decor } from './decor.tsx'
import { plantGeometry } from './plant-geometry.ts'
import { skyTexture, woodTexture } from './textures.ts'

const BOOK_COLORS = ['#8c3b3b', '#2f6f5e', '#c49a3f', '#4f6a93', '#e9e3d3']
const SHELF_HEIGHTS = [0, 0.55, 1.1]

interface Instance {
  matrix: Matrix4
  color: Color
}

function instanceAt(
  position: [number, number, number],
  scale: [number, number, number],
  color: string,
  rotation: [number, number, number] = [0, 0, 0],
): Instance {
  return {
    matrix: new Matrix4().compose(
      new Vector3(...position),
      new Quaternion().setFromEuler(new Euler(...rotation)),
      new Vector3(...scale),
    ),
    color: new Color(color),
  }
}

// Books are many and alike, so they are a single draw call.
const BOOKS = SHELF_HEIGHTS.flatMap((height, shelf) =>
  Array.from({ length: 11 }, (_unused, book) => {
    const tall = ((book + shelf) % 3) * 0.04
    return instanceAt(
      [-0.7 + book * 0.12 + shelf * 0.02, height + 0.17 + tall / 2, 0],
      [0.08, 0.28 + tall, 0.22],
      BOOK_COLORS[(book + shelf * 2) % BOOK_COLORS.length] ?? '#8c3b3b',
    )
  }),
)

function useInstances(instances: Instance[]) {
  const mesh = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const node = mesh.current
    if (!node) return
    instances.forEach(({ matrix, color }, index) => {
      node.setMatrixAt(index, matrix)
      node.setColorAt(index, color)
    })
    node.instanceMatrix.needsUpdate = true
    if (node.instanceColor) node.instanceColor.needsUpdate = true
    node.computeBoundingSphere()
  }, [instances])
  return mesh
}

function Plant({ position }: { position: [number, number, number] }) {
  const geometry = useMemo(plantGeometry, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh position={position} geometry={geometry} castShadow>
      <meshStandardMaterial vertexColors roughness={0.8} side={DoubleSide} />
    </mesh>
  )
}

function CityWindow({ position, dark }: { position: [number, number, number]; dark: boolean }) {
  return (
    <group position={position}>
      <mesh>
        <planeGeometry args={[2.3, 1.7]} />
        <meshBasicMaterial map={skyTexture(dark)} toneMapped={false} />
      </mesh>
      {[-1.17, 0, 1.17].map((x) => (
        <mesh key={x} position={[x, 0, 0.03]}>
          <boxGeometry args={[0.07, 1.8, 0.05]} />
          <meshStandardMaterial color="#e9e3d3" />
        </mesh>
      ))}
      {[-0.87, 0.87].map((y) => (
        <mesh key={y} position={[0, y, 0.03]}>
          <boxGeometry args={[2.42, 0.07, 0.09]} />
          <meshStandardMaterial color="#e9e3d3" />
        </mesh>
      ))}
    </group>
  )
}

function Shelves() {
  const books = useInstances(BOOKS)
  return (
    <group>
      {SHELF_HEIGHTS.map((height) => (
        <mesh key={height} position={[0, height, 0]}>
          <boxGeometry args={[1.8, 0.05, 0.3]} />
          <meshStandardMaterial color="#6b4a32" />
        </mesh>
      ))}
      <instancedMesh ref={books} args={[undefined, undefined, BOOKS.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial />
      </instancedMesh>
    </group>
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
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.005, 0]}
        scale={[rx + 1.5, rz + 1.4, 1]}
        receiveShadow
      >
        <circleGeometry args={[1, 64]} />
        <meshStandardMaterial color={dark ? '#5a3d48' : '#a8605a'} roughness={1} />
      </mesh>
      <mesh position={[0, 3.2, 0]}>
        <boxGeometry args={[2 * halfWidth, 6.4, 2 * (rz + 3.25)]} />
        <meshStandardMaterial color={dark ? '#41604f' : '#dfe7d6'} roughness={1} side={BackSide} />
      </mesh>
      <mesh position={[0, 0.5, wall - 0.02]}>
        <planeGeometry args={[2 * halfWidth, 1]} />
        <meshStandardMaterial color={dark ? '#5c4230' : '#9a7450'} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.5, 0.02 - wall]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2 * halfWidth, 1]} />
        <meshStandardMaterial color={dark ? '#5c4230' : '#9a7450'} roughness={0.7} />
      </mesh>
      <Decor rx={rx} rz={rz} wall={wall} halfWidth={halfWidth} windowX={windowX} dark={dark} />
      <CityWindow position={[-windowX, 2.05, wall]} dark={dark} />
      <CityWindow position={[windowX, 2.05, wall]} dark={dark} />
      <group position={[0, 0.79, wall + 0.16]} scale={0.8}>
        <Shelves />
      </group>
      <Plant position={[-rx - 1.2, 0, -rz - 1.6]} />
      <Plant position={[rx + 1.2, 0, -rz - 1.6]} />
      <Plant position={[0.6 - halfWidth, 0, -wall - 0.7]} />
      <Plant position={[halfWidth - 0.6, 0, -wall - 0.7]} />
      <group position={[0, 2.85, -rz * 0.15]}>
        {/* Mustard outside and lit inside: the walls are green, and a green shade melts into them. */}
        <mesh>
          <coneGeometry args={[0.55, 0.34, 40, 1, true]} />
          <meshStandardMaterial color="#c49a3f" emissive="#3d2c0c" />
        </mesh>
        <mesh>
          <coneGeometry args={[0.55, 0.34, 40, 1, true]} />
          <meshBasicMaterial color="#f2cd80" side={BackSide} toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.55, 0.018, 10, 56]} />
          <meshStandardMaterial color="#7a5a22" />
        </mesh>
        <mesh position={[0, -0.14, 0]}>
          <sphereGeometry args={[0.11, 24, 16]} />
          <meshBasicMaterial color="#fffaf0" toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 2.2, 6]} />
          <meshBasicMaterial color="#222222" />
        </mesh>
      </group>
    </group>
  )
}
