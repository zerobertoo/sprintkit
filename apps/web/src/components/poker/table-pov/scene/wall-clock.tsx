import { type ThreeEvent, useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import {
  clockHandAngles,
  digitalTimeOf,
  millisecondsToNextMinute,
} from '../../../../lib/table-pov/clock-hands.ts'
import type { Point } from './geometry-parts.ts'
import { digitalClockTexture } from './textures.ts'

const HANDS = [
  { name: 'hour', length: 0.13, width: 0.032, depth: 0.095 },
  { name: 'minute', length: 0.2, width: 0.022, depth: 0.108 },
] as const
// a press released further than this from where it began was a drag to look around
const CLICK_SLACK_PX = 6

function AnalogFace({ now, wood }: { now: Date; wood: string }) {
  const angles = clockHandAngles(now)
  return (
    <>
      <mesh position={[0, 0, 0.035]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.07, 40]} />
        <meshStandardMaterial color={wood} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0, 0.075]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.02, 40]} />
        <meshStandardMaterial color="#f1ede1" roughness={0.6} />
      </mesh>
      {HANDS.map(({ name, length, width, depth }) => (
        // clockwise is a negative turn for whoever faces the wall
        <group key={name} rotation={[0, 0, -angles[name]]}>
          <mesh position={[0, length / 2 - 0.02, depth]}>
            <boxGeometry args={[width, length, 0.012]} />
            <meshBasicMaterial color="#222222" />
          </mesh>
        </group>
      ))}
    </>
  )
}

function DigitalFace({ now, wood }: { now: Date; wood: string }) {
  return (
    <>
      <mesh position={[0, 0, 0.035]}>
        <boxGeometry args={[0.7, 0.34, 0.07]} />
        <meshStandardMaterial color={wood} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0, 0.072]}>
        <planeGeometry args={[0.62, 0.26]} />
        <meshBasicMaterial map={digitalClockTexture(digitalTimeOf(now))} toneMapped={false} />
      </mesh>
    </>
  )
}

/** The clock on the right wall, on this computer's time. Clicking it swaps analog and digital. */
export function WallClock({ position, dark }: { position: Point; dark: boolean }) {
  const invalidate = useThree((state) => state.invalidate)
  const [now, setNow] = useState(() => new Date())
  const [digital, setDigital] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), millisecondsToNextMinute(now))
    // the scene renders on demand
    invalidate()
    return () => clearTimeout(timer)
  }, [now, invalidate])

  const Face = digital ? DigitalFace : AnalogFace

  function swapFace(event: ThreeEvent<MouseEvent>) {
    // the ray crosses several parts of the clock, and each one would swap it back
    event.stopPropagation()
    if (event.delta <= CLICK_SLACK_PX) setDigital((current) => !current)
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a three.js group, and a decorative easter egg
    <group position={position} rotation={[0, -Math.PI / 2, 0]} onClick={swapFace}>
      <Face now={now} wood={dark ? '#6b4a32' : '#80583a'} />
    </group>
  )
}
