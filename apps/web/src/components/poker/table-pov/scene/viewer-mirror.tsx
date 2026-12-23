import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import {
  type BufferGeometry,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  WebGLRenderTarget,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { createGpuCache } from '../../../../lib/table-pov/gpu-cache.ts'
import { MIRROR_SIZE, mirrorPlacement } from '../../../../lib/table-pov/mirror-placement.ts'
import { CharacterHead, characterBodyOf, characterMaterial } from './character.tsx'
import { HEAD_HEIGHT } from './character-geometry.ts'
import { box, merged, painted, placed } from './geometry-parts.ts'
import { faceTexture } from './textures.ts'

const BORDER = 0.025
const GLASS = { width: MIRROR_SIZE.width - 2 * BORDER, height: MIRROR_SIZE.height - 2 * BORDER }
const PICTURE_WIDTH_PX = 384
// Frames the head and shoulders, with room for the tallest hair.
const BUST = { fov: 30, height: 1.275, distance: 1.27 } as const
// A three-quarter view: head on, the glasses' arms are seen edge on.
const TURN = 0.3
const NECK_Z = -0.06

const BRASS = '#c49a3f'

const frames = createGpuCache<RoundedBoxGeometry>()
const trims = createGpuCache<BufferGeometry>()

/** The brass liner around the glass and the knob on top, from the foot of the mirror. */
const trimShape = () =>
  trims.get('trim', () => {
    const { width, height } = MIRROR_SIZE
    const liner = 0.007
    return merged([
      ...[BORDER, height - BORDER].map((y) =>
        box([GLASS.width + liner, liner, liner], [0, y, 0.002], BRASS, 0.002),
      ),
      ...[-1, 1].map((side) =>
        box(
          [liner, GLASS.height, liner],
          [(side * GLASS.width) / 2, height / 2, 0.002],
          BRASS,
          0.002,
        ),
      ),
      box([width * 0.36, 0.018, 0.022], [0, height + 0.006, -0.016], BRASS, 0.008),
      painted(new SphereGeometry(0.016, 14, 10), BRASS, placed([0, height + 0.026, -0.016])),
    ])
  })

const frameShape = () =>
  frames.get(
    'frame',
    () => new RoundedBoxGeometry(MIRROR_SIZE.width, MIRROR_SIZE.height, 0.03, 3, 0.012),
  )
const standShape = () =>
  frames.get('stand', () => new RoundedBoxGeometry(0.05, MIRROR_SIZE.height * 0.7, 0.02, 2, 0.008))

function createPortrait() {
  const scene = new Scene()
  const camera = new PerspectiveCamera(BUST.fov, GLASS.width / GLASS.height, 0.1, 5)
  camera.position.set(0, BUST.height, BUST.distance)
  const target = new WebGLRenderTarget(
    PICTURE_WIDTH_PX,
    Math.round((PICTURE_WIDTH_PX * GLASS.height) / GLASS.width),
    { samples: 4 },
  )
  target.texture.colorSpace = SRGBColorSpace
  return { scene, camera, target }
}

/**
 * A table mirror with the viewer's own bust. It is no reflection: the character is drawn once into a
 * picture, and again only when it changes.
 */
export function ViewerMirror({
  count,
  seed,
  dark,
  deckSize,
  stage,
}: {
  count: number
  deckSize: number
  seed: string
  dark: boolean
  stage: RefObject<HTMLElement | null>
}) {
  const invalidate = useThree((state) => state.invalidate)
  const size = useThree((state) => state.size)
  const [{ scene, camera, target }] = useState(createPortrait)
  const drawn = useRef('')
  const draws = useRef(0)

  useEffect(
    () => () => {
      target.dispose()
      delete stage.current?.dataset.mirrorDraws
    },
    [target, stage],
  )
  useEffect(() => invalidate(), [seed, dark, invalidate])

  useFrame(({ gl }) => {
    // The face's image arrives after its texture, which bumps the version.
    const key = `${seed}:${dark}:${faceTexture(seed, invalidate).version}`
    if (drawn.current === key) return
    drawn.current = key
    gl.setRenderTarget(target)
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    draws.current += 1
    if (stage.current) stage.current.dataset.mirrorDraws = String(draws.current)
    // The room was drawn with the old picture until this frame.
    invalidate()
  })

  const { position, scale } = useMemo(
    () => mirrorPlacement(count, size, deckSize),
    [count, size, deckSize],
  )

  return (
    <>
      {createPortal(
        <>
          <color attach="background" args={[dark ? '#33474a' : '#cfe0e0']} />
          <hemisphereLight args={['#fff4dc', '#8a7560', 1.8]} />
          <directionalLight position={[2, 4, 4]} intensity={0.9} />
          <group position={[0, 0, NECK_Z]} rotation={[0, TURN, 0]}>
            <mesh
              position={[0, 0, -NECK_Z]}
              geometry={characterBodyOf(seed, false, dark, 'none', 1)}
              material={characterMaterial}
            />
            <group position={[0, HEAD_HEIGHT, 0]}>
              <CharacterHead seed={seed} connected />
            </group>
          </group>
        </>,
        scene,
      )}
      <group position={position} scale={scale}>
        <mesh geometry={frameShape()} position={[0, MIRROR_SIZE.height / 2, -0.016]} castShadow>
          <meshStandardMaterial color={dark ? '#6b4a32' : '#80583a'} roughness={0.6} />
        </mesh>
        <mesh geometry={trimShape()}>
          <meshStandardMaterial vertexColors metalness={0.35} roughness={0.4} />
        </mesh>
        <mesh
          geometry={standShape()}
          position={[0, MIRROR_SIZE.height * 0.33, -0.08]}
          rotation={[0.4, 0, 0]}
          castShadow
        >
          <meshStandardMaterial color={dark ? '#6b4a32' : '#80583a'} roughness={0.6} />
        </mesh>
        <mesh position={[0, MIRROR_SIZE.height / 2, 0.001]}>
          <planeGeometry args={[GLASS.width, GLASS.height]} />
          {/* Tone mapped here: three skips it while drawing into the picture. */}
          <meshBasicMaterial map={target.texture} />
        </mesh>
      </group>
    </>
  )
}
