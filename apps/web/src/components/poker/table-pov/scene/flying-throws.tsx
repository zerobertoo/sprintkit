import { useFrame, useThree } from '@react-three/fiber'
import { THROW_AIM } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'
import { type Camera, type Group, type Mesh, Quaternion, Vector3 } from 'three'
import type { PovThrow } from '../../../../hooks/use-pov-throws.ts'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import {
  type ConfettiSurface,
  dome,
  ledge,
  roomFloor,
  tableTop,
} from '../../../../lib/table-pov/confetti-motion.ts'
import { type PovSeat, tableSizeFor } from '../../../../lib/table-pov/seating.ts'
import {
  arcPoint,
  armAngleAt,
  DROP_SECONDS,
  handPointAt,
  impactSecondsOf,
  opacityAt,
  POV_THROWS,
  restSpotNear,
  THROW_IMPACT,
  throwDurationSeconds,
  type Vector,
  WINDUP_SECONDS,
} from '../../../../lib/table-pov/throw-motion.ts'
import { fadingMaterial } from './character.tsx'
import { HEAD_HEIGHT } from './character-geometry.ts'
import type { MotionFlag } from './frame-driver.tsx'
import { confettiCloudGeometry, poseConfettiCloud, throwItemGeometry } from './throw-items.ts'

// The viewer has no body: their throws leave from below the lens and reach them in front of it.
const VIEWER_HAND = new Vector3(0.22, -0.3, -0.6)
const VIEWER_FACE = new Vector3(0, -0.03, -0.75)
const FELT_SPREAD = 0.55
const UP = new Vector3(0, 1, 0)
// Just in front of the face, measured from the middle of the head.
const FACE_DEPTH = 0.215
const HEAD_BACK = -0.06
// A splat on the viewer is close to the lens, so it is drawn smaller and runs down.
const VIEWER_SPLAT_SCALE = 0.55
// How far a splat runs down, on the viewer's lens and on a face.
const VIEWER_SPLAT_RUN = 0.12
// How far a plane leans over onto one wing once down.
const PLANE_LEAN = 0.5
// What drops off the viewer stops nearer the middle: right under the lens it looks huge.
const VIEWER_REST_PULL = 0.55
const FACE_SPLAT_RUN = 0.04
// Where paper can catch on a seated character.
const HEAD_RADIUS = 0.21
const SHOULDERS = { radius: 0.23, height: 1.06 } as const

// From the character's own space to the room's.
function fromSeat(seat: PovSeat, [x, y, z]: Vector): Vector {
  const cos = Math.cos(seat.facing)
  const sin = Math.sin(seat.facing)
  return [seat.body[0] + x * cos + z * sin, y, seat.body[2] - x * sin + z * cos]
}

function surfacesAt(count: number, target: PovSeat | undefined): ConfettiSurface[] {
  const surfaces = [tableTop(tableSizeFor(count), TABLE_HEIGHT), roomFloor]
  if (!target) return surfaces
  const [x, , z] = target.body
  return [
    ...surfaces,
    dome(fromSeat(target, [0, HEAD_HEIGHT, 0]), HEAD_RADIUS),
    ledge(x, z, SHOULDERS.radius, SHOULDERS.height),
  ]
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
  const cloudMesh = useRef<Mesh>(null)
  // Where the hit happened, kept: the viewer may turn their head while it is still on screen.
  const hit = useRef<{ at: Vector3; facing: Quaternion; rest: Vector; heading: Vector3 } | null>(
    null,
  )
  const [material] = useState(() => fadingMaterial.clone())
  useEffect(() => () => material.dispose(), [material])
  const [cloud] = useState(() =>
    POV_THROWS[kind].impact === THROW_IMPACT.burst ? confettiCloudGeometry() : null,
  )
  useEffect(() => () => cloud?.dispose(), [cloud])
  // Also kept, so the viewer turning their head does not bend their own throw.
  const launch = useRef<Vector | null>(null)
  const done = useRef(false)
  const [landing] = useState(() => feltSpot(count))
  const { impact, flightSeconds, lift, scale, tumbles, aimAbove, restHeight, restScale } =
    POV_THROWS[kind]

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
      if (splatMesh.current) splatMesh.current.visible = false
      if (cloudMesh.current) cloudMesh.current.visible = false
      onDone(event.id)
      return
    }
    invalidate()

    const hand = (seconds: number): Vector =>
      thrower
        ? fromSeat(thrower, handPointAt(armAngleAt(seconds)))
        : fromCamera(camera, VIEWER_HAND)
    // Characters turn their heads to the viewer, so their face is on the side of the camera.
    let face: Vector3 | null = null
    if (target) {
      const head = new Vector3(...fromSeat(target, [0, HEAD_HEIGHT, HEAD_BACK]))
      face = head.addScaledVector(camera.position.clone().sub(head).normalize(), FACE_DEPTH)
      face.y += aimAbove
    }
    const to: Vector = atViewer ? fromCamera(camera, VIEWER_FACE) : (face?.toArray() ?? landing)
    const since = elapsed - impactSecondsOf(kind)
    const flying = elapsed >= WINDUP_SECONDS && since < 0

    // The viewer's own hand is not on screen until the item leaves it.
    node.visible = thrower !== undefined || elapsed >= WINDUP_SECONDS
    material.opacity = opacityAt(kind, elapsed)

    if (elapsed < WINDUP_SECONDS) {
      node.position.set(...hand(elapsed))
      node.scale.setScalar(scale)
      node.lookAt(...to)
    } else if (since < 0) {
      const progress = (elapsed - WINDUP_SECONDS) / flightSeconds
      launch.current ??= hand(WINDUP_SECONDS)
      const from = launch.current
      const at = arcPoint(from, to, progress, lift)
      node.position.set(...at)
      node.scale.setScalar(scale)
      node.lookAt(...arcPoint(from, to, progress + 0.02, lift))
      if (tumbles) {
        shape.rotation.set(progress * 9, progress * 5, 0)
      }
    } else {
      if (!hit.current) {
        const at = new Vector3(...to)
        const towardsLens = camera.position.clone().sub(at).normalize()
        const stuckToSomeone = aim.type === THROW_AIM.seat
        // What bounces off someone ends on the table in front of them.
        const beside = atViewer ? camera.position.toArray() : (target?.body ?? to)
        const [x, z] = restSpotNear(beside[0], beside[2], tableSizeFor(count))
        hit.current = {
          at,
          facing: new Quaternion().setFromUnitVectors(UP, stuckToSomeone ? towardsLens : UP),
          rest: atViewer
            ? [x * VIEWER_REST_PULL, TABLE_HEIGHT + restHeight, z * VIEWER_REST_PULL]
            : [x, TABLE_HEIGHT + restHeight, z],
          heading: at
            .clone()
            .sub(new Vector3(...(launch.current ?? to)))
            .setY(0),
        }
      }
      const { at, facing, rest, heading } = hit.current
      node.visible = impact === THROW_IMPACT.bounce
      if (impact === THROW_IMPACT.bounce) {
        const dropped = Math.min(1, since / DROP_SECONDS)
        const from = at.toArray()
        node.position.set(...arcPoint(from, rest, dropped, 0.16))
        node.scale.setScalar(scale + (restScale - scale) * dropped)
        if (dropped < 1 && tumbles) shape.rotation.set(dropped * 5, dropped * 3, 0)
        // A plane ends level, still pointing the way it flew.
        if (!tumbles) {
          node.lookAt(node.position.clone().add(heading))
          node.rotateZ(PLANE_LEAN * dropped)
        }
      }
      const blot = splatMesh.current
      if (blot) {
        const size = scale * (atViewer ? VIEWER_SPLAT_SCALE : 1)
        blot.visible = true
        // On a colleague it goes with them if they change places.
        if (target) blot.position.set(...to)
        else blot.position.copy(at)
        const run = atViewer ? VIEWER_SPLAT_RUN : target ? FACE_SPLAT_RUN : 0
        blot.position.y -= run * Math.min(1, since / 2)
        blot.quaternion.copy(facing)
        blot.scale.setScalar(size * Math.min(1, 0.4 + since * 6))
      }
      const paper = cloudMesh.current
      if (paper && cloud) {
        paper.visible = true
        paper.position.copy(at)
        // Off someone it flies back over the table; the table's middle is the origin.
        const out = Math.hypot(at.x, at.z) || 1
        const towards = target ? ([-at.x / out, -at.z / out] as const) : undefined
        poseConfettiCloud(cloud, since, at.toArray(), surfacesAt(count, target), towards)
      }
    }

    // What just lies there asks for frames without counting them as animation.
    const settling = impact === THROW_IMPACT.splat ? 0.3 : cloud ? 2.5 : DROP_SECONDS
    if (flying || (since >= 0 && since < settling)) motion.moving = true
  })

  return (
    <>
      <group ref={item} visible={false}>
        <mesh ref={body} geometry={throwItemGeometry(kind)} material={material} />
      </group>
      {impact === THROW_IMPACT.splat && (
        <mesh
          ref={splatMesh}
          geometry={throwItemGeometry('splat')}
          material={material}
          visible={false}
        />
      )}
      {cloud && (
        // Its corners move after the first frame, so its bounds cannot be trusted for culling.
        <mesh
          ref={cloudMesh}
          geometry={cloud}
          material={material}
          visible={false}
          frustumCulled={false}
        />
      )}
    </>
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

  return (
    <>
      {/* Never seen: it has the fading shader compiled along with the room, not on the first throw. */}
      <mesh visible={false} geometry={throwItemGeometry('splat')} material={fadingMaterial} />
      {flights.map((flight) => (
        <ThrownItem key={flight.event.id} flight={flight} {...shared} />
      ))}
    </>
  )
}
