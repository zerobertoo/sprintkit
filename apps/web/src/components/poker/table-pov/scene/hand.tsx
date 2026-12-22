import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { Euler, type Group, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { type Look, povFov, povPose } from '../../../../lib/table-pov/camera.ts'
import { MAX_ANIMATION_STEP_SECONDS } from '../../../../lib/table-pov/frame-policy.ts'
import {
  HAND_CARD_ASPECT,
  type HandLayout,
  handLift,
  OFF_STAGE,
  stagePointToCameraSpace,
} from '../../../../lib/table-pov/hand-layout.ts'
import { projectToStage } from '../../../../lib/table-pov/project-to-stage.ts'
import type { CardTextures } from '../../table3d/use-card-textures.ts'
import { viewerHandGeometry } from './character-geometry.ts'
import type { MotionFlag } from './frame-driver.tsx'

// Near enough to clear the table rail.
const HAND_DISTANCE = 0.6
const DAMPING = 14
const SETTLED = 0.3
const HAND_GEOMETRY_WIDTH = 0.13

export interface HandProps {
  count: number
  cards: readonly string[]
  layout: HandLayout
  textures: CardTextures
  selected: string | null
  // The card under the pointer or holding the focus.
  raised: number | null
  enabled: boolean
  // Voting is closed: the hand goes down, out of the way of the table.
  lowered: boolean
  calm: boolean
  motion: MotionFlag
  bodyColor: string
  buttons: Map<string, HTMLElement>
}

/**
 * The viewer's own cards and hands, fixed to the body rather than to the head: turning to look around
 * leaves them behind, while the small lean toward the pointer does not move them on screen, or they
 * would slip away from the cursor. It also keeps the HTML button of each card on top of its card.
 */
export function Hand({
  count,
  cards,
  layout,
  textures,
  selected,
  raised,
  enabled,
  lowered,
  calm,
  motion,
  bodyColor,
  buttons,
}: HandProps) {
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const meshes = useRef<(Group | null)[]>([])
  const lifts = useRef<number[]>([])
  const projected = useRef(new Vector3())
  const anchor = useRef<Group>(null)
  const [scratch] = useState(() => ({
    body: new Matrix4(),
    head: new Matrix4(),
    angles: new Euler(0, 0, 0, 'YXZ'),
    turn: new Quaternion(),
    seat: new Vector3(),
    scale: new Vector3(1, 1, 1),
  }))
  const fov = povFov(count, size.width / size.height)
  const at = (x: number, y: number, distance: number) =>
    stagePointToCameraSpace(x, y, size, fov, distance)
  const unitsPerPixel = -at(size.width / 2 - 1, size.height / 2, HAND_DISTANCE)[0]
  const width = layout.cardWidthPx * unitsPerPixel
  const height = width * HAND_CARD_ASPECT

  useEffect(() => invalidate(), [layout, selected, raised, lowered, invalidate])

  useFrame(({ camera }, delta) => {
    camera.updateMatrixWorld()
    const group = anchor.current
    if (!group) return
    const { position, pitch } = povPose(count)
    const look: Look = camera.userData.deliberateLook ?? { yaw: 0, pitch: 0 }
    const { body, head, angles, turn, seat, scale } = scratch
    seat.set(...position)
    body.compose(seat, turn.setFromEuler(angles.set(pitch, 0, 0)), scale)
    head.compose(seat, turn.setFromEuler(angles.set(pitch + look.pitch, look.yaw, 0)), scale)
    group.matrix.copy(camera.matrixWorld).multiply(head.invert()).multiply(body)
    group.matrixWorldNeedsUpdate = true
    let moving = false
    layout.cards.forEach((spot, index) => {
      const card = cards[index]
      const mesh = meshes.current[index]
      if (card === undefined || !mesh) return
      const target = handLift({
        rows: layout.rows,
        cardWidthPx: layout.cardWidthPx,
        chosen: card === selected,
        raised: index === raised && enabled,
        lowered,
      })
      const lift = calm
        ? target
        : MathUtils.damp(
            lifts.current[index] ?? target,
            target,
            DAMPING,
            Math.min(delta, MAX_ANIMATION_STEP_SECONDS),
          )
      lifts.current[index] = lift
      if (Math.abs(lift - target) > SETTLED) moving = true
      // Each card a hair nearer than the one before, so the overlap never flickers.
      mesh.position.set(...at(spot.x, spot.y - lift, HAND_DISTANCE - index * 0.0004))

      const button = buttons.get(card)
      if (!button) return
      const { x, y, behind } = projectToStage(
        mesh.getWorldPosition(projected.current),
        camera,
        size,
      )
      // Behind the head the projection is mirrored; the button leaves the stage but keeps the focus.
      button.style.transform = behind
        ? OFF_STAGE
        : `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${spot.rotation}rad)`
    })
    if (moving) {
      motion.moving = true
      invalidate()
    }
  })

  const handScale = (width * 0.9) / HAND_GEOMETRY_WIDTH
  const first = layout.cards[0]
  const last = layout.cards.at(-1)

  return (
    <group ref={anchor} matrixAutoUpdate={false}>
      {cards.map((card, index) => (
        <group
          key={card}
          ref={(group) => {
            meshes.current[index] = group
          }}
          rotation={[0, 0, -(layout.cards[index]?.rotation ?? 0)]}
        >
          <mesh>
            <planeGeometry args={[width, height]} />
            <meshBasicMaterial
              map={textures.face(card)}
              color={enabled ? '#ffffff' : '#9a9a9a'}
              transparent
              alphaTest={0.02}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      {!lowered &&
        first &&
        last &&
        [
          { side: -1, x: first.x - layout.cardWidthPx * 0.35, y: first.y },
          { side: 1, x: last.x + layout.cardWidthPx * 0.35, y: last.y },
        ].map(({ side, x, y }) => (
          <mesh
            key={side}
            geometry={viewerHandGeometry(bodyColor, side)}
            position={at(x, y + layout.cardWidthPx * 0.6, HAND_DISTANCE + 0.02)}
            // Fingers up the screen, leaning in toward the cards.
            rotation={[-Math.PI / 2, side * 0.35, 0]}
            scale={handScale}
          >
            <meshStandardMaterial vertexColors roughness={0.8} />
          </mesh>
        ))}
    </group>
  )
}
