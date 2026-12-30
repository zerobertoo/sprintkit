import { useFrame, useThree } from '@react-three/fiber'
import { THROW_AIM } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'
import { type Camera, type Group, type Mesh, Vector3 } from 'three'
import type { PovThrow } from '../../../../hooks/use-pov-throws.ts'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { type PovSeat, tableSizeFor } from '../../../../lib/table-pov/seating.ts'
import {
  arcPoint,
  armAngleAt,
  handPointAt,
  impactSecondsOf,
  POV_THROWS,
  THROW_IMPACT,
  throwDurationSeconds,
  type Vector,
  WINDUP_SECONDS,
} from '../../../../lib/table-pov/throw-motion.ts'
import { characterMaterial } from './character.tsx'
import { HEAD_HEIGHT } from './character-geometry.ts'
import type { MotionFlag } from './frame-driver.tsx'
import { throwItemGeometry } from './throw-items.ts'

// The viewer has no body: their throws leave from below the lens and reach them in front of it.
const VIEWER_HAND = new Vector3(0.22, -0.3, -0.6)
const VIEWER_FACE = new Vector3(0, -0.14, -0.75)
const FELT_SPREAD = 0.55
// From the character's own space to the room's.
function fromSeat(seat: PovSeat, [x, y, z]: Vector): Vector {
  const cos = Math.cos(seat.facing)
  const sin = Math.sin(seat.facing)
  return [seat.body[0] + x * cos + z * sin, y, seat.body[2] - x * sin + z * cos]
}

function fromCamera(camera: Camera, point: Vector3): Vector {
  return camera.localToWorld(point.clone()).toArray()
}

function feltSpot(count: number): Vector {
  const { rx, rz } = tableSizeFor(count)
  const angle = Math.random() * 2 * Math.PI
  const reach = Math.sqrt(Math.random()) * FELT_SPREAD
  return [Math.cos(angle) * rx * reach, TABLE_HEIGHT + 0.03, Math.sin(angle) * rz * reach]
}

interface ThrownItemProps {
  flight: PovThrow
  count: number
  viewerId: string
  seats: ReadonlyMap<string, PovSeat>
  motion: MotionFlag
  onDone: (eventId: string) => void
}

function ThrownItem({ flight, count, viewerId, seats, motion, onDone }: ThrownItemProps) {
  const { event, startedAt } = flight
  const { kind, aim, throwerId } = event
  const item = useRef<Group>(null)
  const body = useRef<Mesh>(null)
  const splatMesh = useRef<Mesh>(null)
  const done = useRef(false)
  const [landing] = useState(() => feltSpot(count))
  const { impact, flightSeconds, lift, scale, tumbles, aimAbove } = POV_THROWS[kind]

  useFrame(({ camera, invalidate }) => {
    const node = item.current
    const shape = body.current
    if (!node || !shape || done.current) return
    const elapsed = (performance.now() - startedAt) / 1000
    const thrower = seats.get(throwerId)
    const target = aim.type === THROW_AIM.seat ? seats.get(aim.participantId) : undefined
    const atViewer = aim.type === THROW_AIM.seat && aim.participantId === viewerId
    // Someone who left mid-throw takes it with them.
    const missing =
      (throwerId !== viewerId && !thrower) || (aim.type === THROW_AIM.seat && !atViewer && !target)
    if (missing || elapsed >= throwDurationSeconds(kind)) {
      done.current = true
      node.visible = false
      onDone(event.id)
      return
    }
    invalidate()

    const hand = (seconds: number): Vector =>
      thrower
        ? fromSeat(thrower, handPointAt(armAngleAt(seconds)))
        : fromCamera(camera, VIEWER_HAND)
    const to: Vector = atViewer
      ? fromCamera(camera, VIEWER_FACE)
      : target
        ? fromSeat(target, [0, HEAD_HEIGHT + aimAbove, 0.08])
        : landing
    const since = elapsed - impactSecondsOf(kind)
    const after = Math.max(0, since) / (throwDurationSeconds(kind) - impactSecondsOf(kind))
    const flying = elapsed >= WINDUP_SECONDS && since < 0

    // The viewer's own hand is not on screen until the item leaves it.
    node.visible = thrower !== undefined || elapsed >= WINDUP_SECONDS
    if (splatMesh.current) splatMesh.current.visible = since >= 0

    if (elapsed < WINDUP_SECONDS) {
      node.position.set(...hand(elapsed))
      node.scale.setScalar(scale)
      node.lookAt(...to)
    } else if (since < 0) {
      const progress = (elapsed - WINDUP_SECONDS) / flightSeconds
      const from = hand(WINDUP_SECONDS)
      const at = arcPoint(from, to, progress, lift)
      node.position.set(...at)
      node.scale.setScalar(scale)
      node.lookAt(...arcPoint(from, to, progress + 0.02, lift))
      if (tumbles) {
        shape.rotation.set(progress * 9, progress * 5, 0)
      }
    } else if (impact === THROW_IMPACT.burst) {
      node.position.set(to[0], to[1] - 0.35 * after * after, to[2])
      node.scale.setScalar(scale + 4 * Math.sqrt(after) * (1 - after ** 4))
      shape.rotation.y = after * 2
    } else if (impact === THROW_IMPACT.splat) {
      node.position.set(...to)
      node.rotation.set(0, 0, 0)
      shape.visible = false
      node.scale.setScalar(scale * Math.min(1, since * 10) * (1 - after ** 8))
    } else {
      // Bounces off and drops.
      node.position.set(to[0], to[1] + 0.15 * after - 0.6 * after * after, to[2])
      node.scale.setScalar(scale * (1 - after))
    }

    // A splat that just lies there asks for frames without counting them as animation.
    if (flying || since < 0.3) motion.moving = true
  })

  return (
    <group ref={item} visible={false}>
      <mesh ref={body} geometry={throwItemGeometry(kind)} material={characterMaterial} />
      {impact === THROW_IMPACT.splat && (
        <mesh
          ref={splatMesh}
          geometry={throwItemGeometry('splat')}
          material={characterMaterial}
          visible={false}
        />
      )}
    </group>
  )
}

export function FlyingThrows({
  flights,
  ...shared
}: Omit<ThrownItemProps, 'flight'> & { flights: readonly PovThrow[] }) {
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    if (flights.length > 0) invalidate()
  }, [flights, invalidate])

  return flights.map((flight) => <ThrownItem key={flight.event.id} flight={flight} {...shared} />)
}
