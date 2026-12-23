import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { type Group, Shape } from 'three'
import { useLanguage } from '../../../../hooks/use-copy.ts'
import { useMotionLevel } from '../../../../hooks/use-motion-level.ts'
import { clockFlipPose } from '../../../../lib/table-pov/clock-flip.ts'
import {
  clockHandAngles,
  digitalDateOf,
  digitalTimeOf,
  millisecondsToNextMinute,
} from '../../../../lib/table-pov/clock-hands.ts'
import type { Point } from './geometry-parts.ts'
import { clockDialTexture, digitalClockTexture } from './textures.ts'

const BRASS = '#c49a3f'
const FLIP_SECONDS = 0.5
// half of the digital face, the wider of the two
const HALF_WIDTH = 0.36

/** A tapered hand pointing at twelve, with a short counterweight behind the pin. */
function handShape(length: number, width: number): Shape {
  const shape = new Shape()
  shape.moveTo(-width * 0.3, 0)
  shape.lineTo(-width * 0.6, -0.055)
  shape.lineTo(width * 0.6, -0.055)
  shape.lineTo(width * 0.3, 0)
  shape.lineTo(width / 2, length * 0.2)
  shape.lineTo(0, length)
  shape.lineTo(-width / 2, length * 0.2)
  shape.closePath()
  return shape
}

const HANDS = [
  { name: 'hour', shape: handShape(0.145, 0.034), depth: 0.09 },
  { name: 'minute', shape: handShape(0.218, 0.026), depth: 0.097 },
] as const
// a press released further than this from where it began was a drag to look around
const CLICK_SLACK_PX = 6

function AnalogFace({ now, wood }: { now: Date; wood: string }) {
  const invalidate = useThree((state) => state.invalidate)
  const angles = clockHandAngles(now)
  return (
    <>
      <mesh position={[0, 0, 0.035]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.31, 0.31, 0.07, 48]} />
        <meshStandardMaterial color={wood} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0, 0.072]}>
        <circleGeometry args={[0.255, 48]} />
        <meshStandardMaterial map={clockDialTexture(invalidate)} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.074]}>
        <torusGeometry args={[0.283, 0.028, 16, 64]} />
        <meshStandardMaterial color={wood} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0, 0.078]}>
        <torusGeometry args={[0.254, 0.008, 12, 64]} />
        <meshStandardMaterial color={BRASS} metalness={0.4} roughness={0.35} />
      </mesh>
      {HANDS.map(({ name, shape, depth }) => (
        // clockwise is a negative turn for whoever faces the wall
        <mesh key={name} position={[0, 0, depth]} rotation={[0, 0, -angles[name]]}>
          <shapeGeometry args={[shape]} />
          <meshBasicMaterial color="#1f1812" />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.096]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.017, 0.017, 0.014, 20]} />
        <meshStandardMaterial color={BRASS} metalness={0.4} roughness={0.35} />
      </mesh>
    </>
  )
}

function DigitalFace({ now, wood }: { now: Date; wood: string }) {
  const language = useLanguage()
  const screen = digitalClockTexture(digitalTimeOf(now), digitalDateOf(now, language))
  return (
    <>
      <mesh position={[0, 0, 0.035]}>
        <boxGeometry args={[0.7, 0.34, 0.07]} />
        <meshStandardMaterial color={wood} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0, 0.0712]}>
        <planeGeometry args={[0.64, 0.28]} />
        <meshStandardMaterial color={BRASS} metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.073]}>
        <planeGeometry args={[0.62, 0.26]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
    </>
  )
}

/** The clock above the bookcase, on this computer's time. Clicking it swaps analog and digital. */
export function WallClock({ position, dark }: { position: Point; dark: boolean }) {
  const invalidate = useThree((state) => state.invalidate)
  const [now, setNow] = useState(() => new Date())
  const [digital, setDigital] = useState(false)
  const { calm } = useMotionLevel()
  const body = useRef<Group>(null)
  const flip = useRef<{ progress: number; swapped: boolean } | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), millisecondsToNextMinute(now))
    // the scene renders on demand
    invalidate()
    return () => clearTimeout(timer)
  }, [now, invalidate])

  const Face = digital ? DigitalFace : AnalogFace

  useFrame((_, delta) => {
    const current = flip.current
    if (!current || !body.current) return
    // the first frame after an idle stretch carries the whole wait
    current.progress += Math.min(delta, 1 / 30) / FLIP_SECONDS
    const pose = clockFlipPose(current.progress, HALF_WIDTH)
    body.current.rotation.y = pose.angle
    body.current.position.z = pose.lift
    if (pose.swapped && !current.swapped) {
      current.swapped = true
      // React mounts the new face only after this frame, so the old one waits edge on
      current.progress = 0.5
      body.current.rotation.y = Math.PI / 2
      setDigital((shown) => !shown)
    }
    if (current.progress >= 1) flip.current = null
    invalidate()
  })

  function swapFace(event: ThreeEvent<MouseEvent>) {
    // the ray crosses several parts of the clock, and each one would swap it back
    event.stopPropagation()
    if (event.delta > CLICK_SLACK_PX || flip.current) return
    if (calm) return setDigital((shown) => !shown)
    flip.current = { progress: 0, swapped: false }
    invalidate()
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a three.js group, and a decorative easter egg
    <group position={position} onClick={swapFace}>
      <group ref={body}>
        <Face now={now} wood={dark ? '#6b4a32' : '#80583a'} />
      </group>
    </group>
  )
}
