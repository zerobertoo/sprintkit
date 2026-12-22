import { useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import { clockHandAngles, millisecondsToNextMinute } from '../../../../lib/table-pov/clock-hands.ts'
import type { Point } from './geometry-parts.ts'

const HANDS = [
  { name: 'hour', length: 0.13, width: 0.032, lift: 0 },
  { name: 'minute', length: 0.2, width: 0.022, lift: 0.012 },
] as const

/** The hands of the clock on the right wall, showing this computer's time. */
export function WallClockHands({ position }: { position: Point }) {
  const invalidate = useThree((state) => state.invalidate)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), millisecondsToNextMinute(now))
    // the scene renders on demand
    invalidate()
    return () => clearTimeout(timer)
  }, [now, invalidate])

  const angles = clockHandAngles(now)

  return (
    <group position={position}>
      {HANDS.map(({ name, length, width, lift }) => (
        <group key={name} rotation={[angles[name], 0, 0]}>
          <mesh position={[-lift, length / 2 - 0.02, 0]}>
            <boxGeometry args={[0.012, length, width]} />
            <meshBasicMaterial color="#222222" />
          </mesh>
        </group>
      ))}
    </group>
  )
}
