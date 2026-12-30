import { useFrame, useThree } from '@react-three/fiber'
import type { DrinkKind } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'
import {
  type BufferGeometry,
  DoubleSide,
  type Group,
  MathUtils,
  MeshStandardMaterial,
  Vector3,
} from 'three'
import { avatarLookOf } from '../../../../lib/avatar.ts'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { MAX_ANIMATION_STEP_SECONDS } from '../../../../lib/table-pov/frame-policy.ts'
import { createGpuCache } from '../../../../lib/table-pov/gpu-cache.ts'
import type { PovSeat } from '../../../../lib/table-pov/seating.ts'
import {
  armAngleAt,
  flinchAt,
  isArmSwinging,
  isFlinching,
  latestElapsed,
  THROW_SHOULDER,
} from '../../../../lib/table-pov/throw-motion.ts'
import {
  bodyGeometry,
  CARD_STAND_DEPTH,
  faceGeometry,
  HEAD_HEIGHT,
  headGeometry,
  heldCardsGeometry,
  throwingArmGeometry,
} from './character-geometry.ts'
import type { MotionFlag } from './frame-driver.tsx'
import { cardBackTexture, faceTexture } from './textures.ts'

const NECK_LIMIT = 0.9
const RESEAT_DAMPING = 6
const SETTLED = 0.005

const present = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide })
// Someone who dropped stays at the table, faded and drained of colour.
const away = new MeshStandardMaterial({
  color: '#8d8d8d',
  vertexColors: true,
  roughness: 1,
  transparent: true,
  opacity: 0.45,
  side: DoubleSide,
})

// What is thrown gets a copy of this one each, to fade on its own.
const fading = present.clone()
fading.transparent = true

const geometries = createGpuCache<BufferGeometry>()
geometries.get('face', () => faceGeometry)
geometries.get('held-cards', () => heldCardsGeometry)
const materials = createGpuCache<MeshStandardMaterial>()
materials.get('present', () => present)
materials.get('away', () => away)
materials.get('fading', () => fading)

export const characterMaterial = present
export const fadingMaterial = fading

export const characterName = (participantId: string) => `character:${participantId}`

export function characterBodyOf(
  seed: string,
  thinking: boolean,
  dark: boolean,
  drink: DrinkKind,
  drinkSide: -1 | 1,
  throwing = false,
): BufferGeometry {
  const { bodyColor } = avatarLookOf(seed)
  const key = `body:${bodyColor}:${thinking}:${dark}:${drink}:${drinkSide}:${throwing}`
  return geometries.get(key, () =>
    bodyGeometry(bodyColor, thinking, dark, drink, drinkSide, throwing),
  )
}

/** The head with its accessory and face, around the neck pivot. */
export function CharacterHead({ seed, connected }: { seed: string; connected: boolean }) {
  const invalidate = useThree((state) => state.invalidate)
  const { bodyColor, inkColor, accessory } = avatarLookOf(seed)
  const headShape = geometries.get(`head:${bodyColor}:${accessory}`, () =>
    headGeometry(bodyColor, accessory),
  )

  return (
    <>
      <mesh geometry={headShape} material={connected ? present : away} castShadow />
      <mesh geometry={faceGeometry}>
        <meshBasicMaterial
          map={faceTexture(seed, invalidate)}
          color={connected ? '#ffffff' : inkColor}
          transparent
          opacity={connected ? 1 : 0.45}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
    </>
  )
}

export interface CharacterProps {
  participantId: string
  seat: PovSeat
  seed: string
  connected: boolean
  thinking: boolean
  drink: DrinkKind
  idle: boolean
  calm: boolean
  dark: boolean
  motion: MotionFlag
  // performance.now() moments: when their throws started and when others hit them.
  throwsAt?: readonly number[]
  hitsAt?: readonly number[]
}

export function Character({
  participantId,
  seat,
  seed,
  connected,
  thinking,
  drink,
  idle,
  calm,
  dark,
  motion,
  throwsAt = [],
  hitsAt = [],
}: CharacterProps) {
  const invalidate = useThree((state) => state.invalidate)
  const root = useRef<Group>(null)
  const head = useRef<Group>(null)
  const jolt = useRef<Group>(null)
  const arm = useRef<Group>(null)
  const viewer = useRef(new Vector3())
  const phase = seat.angle * 3
  const material = connected ? present : away
  // Away from the camera, so a neighbour's glass never shows up without its owner.
  const drinkSide = Math.cos(seat.angle) > 0.01 ? -1 : 1
  const throwing = throwsAt.length > 0
  const body = characterBodyOf(seed, thinking, dark, drink, drinkSide, throwing)
  const { bodyColor } = avatarLookOf(seed)

  // Set once: later changes of seat are walked to, frame by frame.
  const [initialSeat] = useState(seat)
  useEffect(() => invalidate(), [seat, invalidate])

  useFrame(({ camera, clock }, frameSeconds) => {
    const node = root.current
    const neck = head.current
    if (!node || !neck?.parent) return
    const delta = Math.min(frameSeconds, MAX_ANIMATION_STEP_SECONDS)
    const [x, , z] = seat.body
    const step = calm ? 1 : 1 - Math.exp(-RESEAT_DAMPING * delta)
    node.position.x = MathUtils.lerp(node.position.x, x, step)
    node.position.z = MathUtils.lerp(node.position.z, z, step)
    // The short way round: facing wraps at ±π, right across the table.
    const offset = seat.facing - node.rotation.y
    node.rotation.y += Math.atan2(Math.sin(offset), Math.cos(offset)) * step

    const now = performance.now()
    const sinceThrow = latestElapsed(throwsAt, now)
    const sinceHit = latestElapsed(hitsAt, now)
    if (arm.current) arm.current.rotation.x = armAngleAt(sinceThrow)
    const flinch = flinchAt(sinceHit)
    node.rotation.z = flinch * 0.07
    if (jolt.current) jolt.current.rotation.x = -flinch * 0.55
    if (throwing || hitsAt.length > 0) invalidate()
    if (isArmSwinging(sinceThrow) || isFlinching(sinceHit)) motion.moving = true

    const time = clock.elapsedTime
    const alive = idle && connected
    const local = neck.parent.worldToLocal(viewer.current.copy(camera.position))
    const yaw = MathUtils.clamp(Math.atan2(local.x, local.z), -NECK_LIMIT, NECK_LIMIT)
    const lookingDown = thinking && alive && Math.sin(time * 0.45 + phase) > -0.2
    const turn = calm ? 1 : Math.min(1, delta * 3)
    neck.rotation.y += ((lookingDown ? 0 : yaw) - neck.rotation.y) * turn
    neck.rotation.x += ((lookingDown ? 0.32 : 0.05) - neck.rotation.x) * turn
    neck.rotation.z = alive ? Math.sin(time * 0.6 + phase) * 0.04 : 0
    neck.position.y = HEAD_HEIGHT + (alive ? Math.sin(time * 1.5 + phase) * 0.006 : 0)

    const reseating =
      Math.hypot(node.position.x - x, node.position.z - z) > SETTLED ||
      Math.abs(Math.sin(seat.facing - node.rotation.y)) > SETTLED
    const neckBehind =
      Math.abs((lookingDown ? 0 : yaw) - neck.rotation.y) > SETTLED ||
      Math.abs((lookingDown ? 0.32 : 0.05) - neck.rotation.x) > SETTLED
    // A living neck is idle motion, which has its own slower beat.
    if (reseating || (!alive && neckBehind)) {
      motion.moving = true
      invalidate()
    }
  })

  return (
    <group
      ref={root}
      name={characterName(participantId)}
      position={initialSeat.body}
      rotation={[0, initialSeat.facing, 0]}
    >
      <mesh geometry={body} material={material} castShadow />
      <group ref={head} position={[0, HEAD_HEIGHT, -0.06]}>
        <group ref={jolt}>
          <CharacterHead seed={seed} connected={connected} />
        </group>
      </group>
      {throwing && (
        <group ref={arm} position={THROW_SHOULDER}>
          <mesh
            geometry={geometries.get(`arm:${bodyColor}`, () => throwingArmGeometry(bodyColor))}
            material={material}
            castShadow
          />
        </group>
      )}
      {thinking && (
        <mesh
          geometry={heldCardsGeometry}
          position={[0, TABLE_HEIGHT + 0.095, CARD_STAND_DEPTH]}
          rotation={[0.2, 0, 0]}
          castShadow
        >
          <meshBasicMaterial
            map={cardBackTexture(dark)}
            transparent
            toneMapped={false}
            side={DoubleSide}
          />
        </mesh>
      )}
    </group>
  )
}
