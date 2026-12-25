import { AdditiveBlending, BackSide, CatmullRomCurve3, SplineCurve, Vector2, Vector3 } from 'three'
import type { Point } from './geometry-parts.ts'
import { lampGlowTexture, lampShadeTexture } from './textures.ts'

const BRASS = '#c49a3f'

// half the outline of the glass, from its tip up to the neck
const BULB_PROFILE = new SplineCurve(
  [
    [0, -0.335],
    [0.05, -0.325],
    [0.09, -0.3],
    [0.108, -0.255],
    [0.098, -0.21],
    [0.065, -0.165],
    [0.043, -0.13],
    [0.04, -0.105],
  ].map(([radius = 0, height = 0]) => new Vector2(radius, height)),
).getPoints(32)

const FILAMENT = new CatmullRomCurve3(
  [
    [-0.016, -0.11],
    [-0.04, -0.22],
    [-0.024, -0.26],
    [-0.008, -0.225],
    [0.008, -0.26],
    [0.024, -0.225],
    [0.04, -0.22],
    [0.016, -0.11],
  ].map(([x = 0, y = 0]) => new Vector3(x, y, 0)),
)

/** A pendant shade with a filament bulb that hangs just below its rim, `drop` under the ceiling. */
export function CeilingLamp({
  position,
  drop,
  dark,
}: {
  position: Point
  drop: number
  dark: boolean
}) {
  return (
    <group position={position}>
      {/* Mustard outside and lit inside, so the shade stands out from the warm walls. */}
      <mesh>
        <coneGeometry args={[0.55, 0.34, 40, 1, true]} />
        <meshStandardMaterial color={BRASS} emissive="#3d2c0c" />
      </mesh>
      <mesh>
        <coneGeometry args={[0.55, 0.34, 40, 1, true]} />
        <meshBasicMaterial map={lampShadeTexture()} side={BackSide} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.55, 0.018, 10, 56]} />
        <meshStandardMaterial color="#7a5a22" />
      </mesh>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.22, 20]} />
        <meshStandardMaterial color="#2b2118" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.075, 0]}>
        <cylinderGeometry args={[0.046, 0.046, 0.07, 24]} />
        <meshStandardMaterial color={BRASS} emissive="#3d2c0c" metalness={0.4} roughness={0.35} />
      </mesh>
      {[-0.055, -0.075, -0.095].map((height) => (
        <mesh key={height} position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.047, 0.006, 8, 32]} />
          <meshStandardMaterial color="#8a6a28" metalness={0.4} roughness={0.35} />
        </mesh>
      ))}
      <mesh>
        <tubeGeometry args={[FILAMENT, 64, 0.0055, 8]} />
        <meshBasicMaterial color="#f08a1d" toneMapped={false} />
      </mesh>
      <mesh>
        <latheGeometry args={[BULB_PROFILE, 32]} />
        <meshBasicMaterial
          color="#ffc04d"
          transparent
          opacity={0.6}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* drawn after the glass from every angle, or looking up would swap the two */}
      <sprite position={[0, -0.23, 0]} scale={0.42} renderOrder={1}>
        <spriteMaterial
          map={lampGlowTexture()}
          // added light turns a pale wall into a white blot
          opacity={dark ? 1 : 0.3}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
      <mesh position={[0, (drop + 0.1) / 2, 0]}>
        <cylinderGeometry args={[0.01, 0.01, drop - 0.1, 6]} />
        <meshBasicMaterial color="#222222" />
      </mesh>
      <mesh position={[0, drop - 0.04, 0]}>
        <cylinderGeometry args={[0.16, 0.09, 0.08, 32]} />
        <meshStandardMaterial color={BRASS} emissive="#3d2c0c" />
      </mesh>
    </group>
  )
}
