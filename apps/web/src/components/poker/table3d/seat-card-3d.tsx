import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { DoubleSide, type Group, type Material, Shape } from 'three'
import { revealStaggerSeconds } from '../../../lib/effects/reveal-flip.ts'
import {
  initialSeatCardMotion,
  seatCardMotionOnExtreme,
  seatCardMotionOnPresence,
  seatCardMotionOnReveal,
  seatCardMotionOnSwap,
  seatCardPoseAt,
} from '../../../lib/table3d/card-motion.ts'
import { CARD_UNITS } from '../../../lib/table3d/card-textures.ts'
import {
  SEAT_CARD_OUTLINE_SHARE,
  SEAT_CARD_REST_HEIGHT,
  seatCardDepth,
} from '../../../lib/table3d/seat-card-layout.ts'
import type { SeatRingPoint } from '../../../lib/table3d/seat-ring.ts'
import { voteWasChanged } from '../../../lib/vote-change.ts'
import type { CardTextures } from './use-card-textures.ts'

// The back and the face lie this far either side of the outline, enough to keep them apart in depth.
const FACE_GAP = 0.002
const CARD_CORNER_SHARE = 8 / CARD_UNITS.width
const HIDDEN_OPACITY = 0.001

export interface SeatCard3dProps {
  position: SeatRingPoint
  width: number
  // The seat has a card on the table: voted, and in the turn.
  present: boolean
  vote: string | undefined
  revealed: boolean
  index: number
  seatCount: number
  extreme: boolean
  isViewer: boolean
  // The viewer's own pick, so a swap brings a new card in although the vote stays hidden.
  ownVote: string | null
  calm: boolean
  textures: CardTextures
  outlineColor: string
  onAnimatingFrame: () => void
}

function roundedRectangle(width: number, depth: number, radius: number): Shape {
  const left = -width / 2
  const bottom = -depth / 2
  const shape = new Shape()
  shape.moveTo(left + radius, bottom)
  shape.lineTo(left + width - radius, bottom)
  shape.quadraticCurveTo(left + width, bottom, left + width, bottom + radius)
  shape.lineTo(left + width, bottom + depth - radius)
  shape.quadraticCurveTo(left + width, bottom + depth, left + width - radius, bottom + depth)
  shape.lineTo(left + radius, bottom + depth)
  shape.quadraticCurveTo(left, bottom + depth, left, bottom + depth - radius)
  shape.lineTo(left, bottom + radius)
  shape.quadraticCurveTo(left, bottom, left + radius, bottom)
  return shape
}

const secondsNow = () => performance.now() / 1000

/**
 * A seat's vote card lying on the felt. It turns over on the reveal spring after its seat's stagger,
 * driven frame by frame only while it moves; the scene renders on demand otherwise.
 */
export function SeatCard3d({
  position,
  width,
  present,
  vote,
  revealed,
  index,
  seatCount,
  extreme,
  isViewer,
  ownVote,
  calm,
  textures,
  outlineColor,
  onAnimatingFrame,
}: SeatCard3dProps) {
  const invalidate = useThree((state) => state.invalidate)
  const motion = useRef(initialSeatCardMotion({ present, revealed }))
  const seen = useRef({ present, revealed, extreme, ownVote })
  const placement = useRef<Group>(null)
  const turn = useRef<Group>(null)
  const materials = useRef<(Material | null)[]>([])
  const depth = seatCardDepth(width)
  // The outline stays in the scene at zero opacity: a material first drawn at the reveal would compile
  // its shader then, and that stalls the flip for seconds on a software renderer.
  const outlined = useRef(extreme && revealed)
  outlined.current = extreme && revealed

  useLayoutEffect(() => {
    const before = seen.current
    const nowSeconds = secondsNow()
    let next = motion.current
    if (present !== before.present) {
      next = seatCardMotionOnPresence(next, { present, fromViewer: isViewer, nowSeconds, calm })
    } else if (present && isViewer && voteWasChanged(before.ownVote, ownVote)) {
      next = seatCardMotionOnSwap(next, { nowSeconds, calm })
    }
    if (revealed !== before.revealed) {
      next = seatCardMotionOnReveal(next, {
        revealed,
        extreme,
        delaySeconds: revealStaggerSeconds(index, seatCount),
        nowSeconds,
        calm,
      })
    } else if (revealed && extreme !== before.extreme) {
      next = seatCardMotionOnExtreme(next, { extreme, nowSeconds, calm })
    }
    seen.current = { present, revealed, extreme, ownVote }
    motion.current = next
    invalidate()
  }, [present, revealed, extreme, ownVote, isViewer, index, seatCount, calm, invalidate])

  useEffect(() => invalidate(), [position.x, position.z, width, invalidate])

  useFrame(() => {
    const group = placement.current
    if (!group || !turn.current) return
    const pose = seatCardPoseAt(motion.current, secondsNow())
    group.position.set(
      position.x + pose.shakeFraction * width,
      SEAT_CARD_REST_HEIGHT + pose.liftFraction * width,
      position.z + pose.slideTowardViewer * depth,
    )
    group.scale.setScalar(pose.scale)
    group.rotation.y = pose.spinRadians
    group.visible = pose.opacity > HIDDEN_OPACITY
    turn.current.rotation.z = pose.flipRadians
    const [back, face, outlineMaterial] = materials.current
    for (const material of [back, face]) {
      if (material) material.opacity = pose.opacity
    }
    if (outlineMaterial) outlineMaterial.opacity = outlined.current ? pose.opacity : 0
    if (pose.settled) return
    onAnimatingFrame()
    invalidate()
  })

  // A leaving card keeps showing the value it had while it turns back and goes.
  const lastVote = useRef(vote)
  if (vote !== undefined) lastVote.current = vote
  const shownVote = vote ?? (present ? undefined : lastVote.current)
  const faceTexture = shownVote === undefined ? textures.back() : textures.face(shownVote)
  const outline = width * SEAT_CARD_OUTLINE_SHARE
  const outlineShape = useMemo(
    () =>
      roundedRectangle(
        width + 2 * outline,
        depth + 2 * outline,
        width * CARD_CORNER_SHARE + outline,
      ),
    [width, depth, outline],
  )

  return (
    <group ref={placement}>
      <group ref={turn}>
        {/* Lays the planes flat with the card's top toward the far side, so values read upright. */}
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <mesh position={[0, 0, FACE_GAP]}>
            <planeGeometry args={[width, depth]} />
            <meshStandardMaterial
              ref={(material) => {
                materials.current[0] = material
              }}
              map={textures.back()}
              transparent
              alphaTest={0.02}
              roughness={0.75}
              metalness={0}
            />
          </mesh>
          <mesh position={[0, 0, -FACE_GAP]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[width, depth]} />
            <meshStandardMaterial
              ref={(material) => {
                materials.current[1] = material
              }}
              map={faceTexture}
              transparent
              alphaTest={0.02}
              roughness={0.75}
              metalness={0}
            />
          </mesh>
          <mesh>
            <shapeGeometry args={[outlineShape]} />
            <meshBasicMaterial
              ref={(material) => {
                materials.current[2] = material
              }}
              color={outlineColor}
              side={DoubleSide}
              transparent
            />
          </mesh>
        </group>
      </group>
    </group>
  )
}
