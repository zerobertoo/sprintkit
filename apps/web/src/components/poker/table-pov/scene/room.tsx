import { BackSide, DoubleSide } from 'three'
import { tableSizeFor } from '../../../../lib/table-pov/seating.ts'
import { skyTexture, woodTexture } from './textures.ts'

const BOOK_COLORS = ['#8c3b3b', '#2f6f5e', '#c49a3f', '#4f6a93', '#e9e3d3']
const SHELF_HEIGHTS = [0, 0.55, 1.1]
const BOOKS = Array.from({ length: 11 }, (_unused, book) => book)
const LEAVES = Array.from({ length: 18 }, (_unused, leaf) => leaf)

function Plant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.28, 0.2, 0.5, 24]} />
        <meshStandardMaterial color="#b0674a" roughness={0.9} />
      </mesh>
      {LEAVES.map((leaf) => (
        <mesh
          key={leaf}
          position={[Math.cos(leaf * 2.4) * 0.22, 0.65 + leaf * 0.055, Math.sin(leaf * 2.4) * 0.22]}
          rotation={[0.5, leaf * 2.4, 0.6]}
          scale={[0.13, 0.3, 0.04]}
        >
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={leaf % 2 ? '#3f7a4c' : '#55925c'} roughness={0.8} />
        </mesh>
      ))}
    </group>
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
  return (
    <group>
      {SHELF_HEIGHTS.map((height, shelf) => (
        <group key={height} position={[0, height, 0]}>
          <mesh>
            <boxGeometry args={[1.6, 0.05, 0.3]} />
            <meshStandardMaterial color="#6b4a32" />
          </mesh>
          {BOOKS.map((book) => {
            const tall = ((book + shelf) % 3) * 0.04
            return (
              <mesh key={book} position={[-0.7 + book * 0.12 + shelf * 0.02, 0.17 + tall / 2, 0]}>
                <boxGeometry args={[0.08, 0.28 + tall, 0.22]} />
                <meshStandardMaterial
                  color={BOOK_COLORS[(book + shelf * 2) % BOOK_COLORS.length]}
                />
              </mesh>
            )
          })}
        </group>
      ))}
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
          map={woodTexture(dark ? '#3a2a1d' : '#b48d66', 5, 6)}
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
        <meshStandardMaterial color={dark ? '#33252f' : '#a8605a'} roughness={1} />
      </mesh>
      <mesh position={[0, 3.2, 0]}>
        <boxGeometry args={[2 * halfWidth, 6.4, 2 * (rz + 3.25)]} />
        <meshStandardMaterial color={dark ? '#263a31' : '#dfe7d6'} roughness={1} side={BackSide} />
      </mesh>
      <mesh position={[0, 0.5, wall - 0.02]}>
        <planeGeometry args={[2 * halfWidth, 1]} />
        <meshStandardMaterial color={dark ? '#3a281c' : '#9a7450'} roughness={0.7} />
      </mesh>
      <CityWindow position={[-windowX, 2.05, wall]} dark={dark} />
      <CityWindow position={[windowX, 2.05, wall]} dark={dark} />
      <group position={[0, 1.35, wall + 0.16]} scale={0.8}>
        <Shelves />
      </group>
      <Plant position={[-rx - 1.2, 0, -rz - 1.6]} />
      <Plant position={[rx + 1.2, 0, -rz - 1.6]} />
      <group position={[0, 2.85, -rz * 0.15]}>
        <mesh>
          <coneGeometry args={[0.55, 0.34, 40, 1, true]} />
          <meshStandardMaterial color="#2f6f5e" side={DoubleSide} />
        </mesh>
        <mesh position={[0, -0.14, 0]}>
          <sphereGeometry args={[0.11, 24, 16]} />
          <meshBasicMaterial color="#ffe7b0" />
        </mesh>
        <mesh position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 2.2, 6]} />
          <meshBasicMaterial color="#222222" />
        </mesh>
      </group>
    </group>
  )
}
