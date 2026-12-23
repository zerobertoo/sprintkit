import { useEffect, useMemo } from 'react'
import { type BufferGeometry, CylinderGeometry } from 'three'
import { wallFramesFor } from '../../../../lib/table-pov/wall-frames.ts'
import { useWallPictureStore } from '../../../../stores/wall-picture-store.ts'
import { airConditionerParts } from './air-conditioner-geometry.ts'
import { bookcaseParts } from './bookcase-geometry.ts'
import { doorParts } from './door-geometry.ts'
import { box, limb, merged, type Point, painted, placed, stood } from './geometry-parts.ts'
import { coffeeParts, sideboardParts, waterCoolerParts } from './kitchen-geometry.ts'
import { sofaParts } from './sofa-geometry.ts'
import { boardTexture, reloadWallPictures, rugTexture, wallPictureTexture } from './textures.ts'
import { WallClock } from './wall-clock.tsx'
import { windowParts } from './window-geometry.ts'

const BRASS = '#c49a3f'
const BOARD_Z = -0.9
const PICTURE_HEIGHT = 1.9
const CLOCK_HEIGHT = 2.62
const doorDepthOf = (rz: number) => rz + 1.1

export interface DecorProps {
  rx: number
  rz: number
  wall: number
  halfWidth: number
  windowX: number
  dark: boolean
}

function skirtingParts({ wall, halfWidth, dark }: DecorProps): BufferGeometry[] {
  const trim = dark ? '#b7ad99' : '#e9e3d3'
  return [
    [0.07, 0.14],
    [1.02, 0.05],
    [0.985, 0.022],
    [3.55, 0.09],
    [3.62, 0.05],
  ].flatMap(([y = 0, height = 0]) => {
    const depth = y === 3.62 ? 0.09 : 0.035
    return [
      ...[-1, 1].map((end) =>
        box([2 * halfWidth, height, depth], [0, y, end * (wall + 0.02)], trim),
      ),
      ...[-1, 1].map((side) =>
        box([depth, height, -2 * wall], [side * (halfWidth - 0.02), y, 0], trim),
      ),
    ]
  })
}

/** A moulded frame with a brass liner, around a picture facing +z. */
function pictureFrameParts(width: number, height: number, wood: string): BufferGeometry[] {
  const bars = (inset: number, bar: number, depth: number, z: number, color: string) => [
    ...[-1, 1].map((end) =>
      box([width + 2 * inset + bar, bar, depth], [0, end * (height / 2 + inset), z], color, 0.014),
    ),
    ...[-1, 1].map((side) =>
      box([bar, height + 2 * inset + bar, depth], [side * (width / 2 + inset), 0, z], color, 0.014),
    ),
  ]
  return [
    box([width + 0.06, height + 0.06, 0.03], [0, 0, 0.022], wood, 0.008),
    ...bars(0.042, 0.06, 0.055, 0.05, wood),
    ...bars(0.008, 0.02, 0.03, 0.055, BRASS),
  ]
}

function boardFrameParts(halfWidth: number, wood: string): BufferGeometry[] {
  const x = -halfWidth + 0.05
  const marker = (z: number, color: string) =>
    limb([x + 0.075, 1.125, z], [x + 0.075, 1.125, z + 0.13], 0.014, color)
  return [
    box([0.05, 1.52, 2.52], [-halfWidth + 0.03, 1.85, BOARD_Z], '#e4e0d4'),
    ...[-1, 1].map((end) => box([0.07, 0.07, 2.56], [x, 1.85 + end * 0.745, BOARD_Z], wood, 0.02)),
    ...[-1, 1].map((side) =>
      box([0.07, 1.56, 0.07], [x, 1.85, BOARD_Z + side * 1.245], wood, 0.02),
    ),
    box([0.13, 0.025, 1.5], [x + 0.06, 1.095, BOARD_Z], wood, 0.01),
    marker(BOARD_Z - 0.4, '#2f6f5e'),
    marker(BOARD_Z - 0.2, '#c0473a'),
    marker(BOARD_Z, '#4f6a93'),
    box([0.08, 0.05, 0.16], [x + 0.075, 1.135, BOARD_Z + 0.4], '#5a3d29', 0.012),
  ]
}

function frameParts(props: DecorProps): BufferGeometry[] {
  const { rz, halfWidth, dark } = props
  const wood = dark ? '#6b4a32' : '#80583a'
  return [
    ...boardFrameParts(halfWidth, wood),
    ...wallFramesFor(props).flatMap(({ x, z, yaw, width, height }) =>
      stood(pictureFrameParts(width, height, wood), [x, PICTURE_HEIGHT, z], yaw),
    ),
    // the brass cap of the lamp
    painted(new CylinderGeometry(0.07, 0.1, 0.09, 24), BRASS, placed([0, 3.06, -rz * 0.15])),
  ]
}

/** The part of the room behind the viewer that turning the head all the way shows. */
function rearParts({ rz, wall, halfWidth, dark }: DecorProps): BufferGeometry[] {
  const wood = dark ? '#6b4a32' : '#80583a'
  const panel = dark ? '#946a46' : '#a5754b'
  const cloth = dark ? '#8a4f4c' : '#b8645c'
  const cushion = dark ? '#a08a68' : '#e7cfa3'
  const trim = dark ? '#b7ad99' : '#f1ead9'
  const teal = dark ? '#3a5f5c' : '#4c807a'
  const sand = dark ? '#8f8270' : '#d9cbb0'
  const sideboard: Point = [-halfWidth + 0.28, 0, rz + 0.35]

  return [
    ...stood(airConditionerParts(), [halfWidth, 3.17, 0.75], -Math.PI / 2),
    ...stood(doorParts(wood, trim), [halfWidth, 0, doorDepthOf(rz)], -Math.PI / 2),
    ...stood([...sideboardParts(wood, panel), ...coffeeParts(cloth)], sideboard, Math.PI / 2),
    ...stood(waterCoolerParts(), [-halfWidth + 0.24, 0, rz + 1.72], Math.PI / 2),
    ...stood(
      sofaParts({ cloth, seat: cushion, wood }, 'left'),
      [-halfWidth * 0.5, 0, -wall - 0.45],
      Math.PI,
    ),
    ...stood(
      sofaParts({ cloth: teal, seat: sand, wood }, 'right'),
      [halfWidth * 0.5, 0, -wall - 0.45],
      Math.PI,
    ),
  ]
}

/** Furniture and wall pieces, merged into one mesh besides the printed surfaces. */
export function Decor(props: DecorProps) {
  const { rx, rz, wall, halfWidth, windowX, dark } = props
  const solid = useMemo(() => {
    const size = { rx, rz, wall, halfWidth, windowX, dark }
    return merged([
      ...skirtingParts(size),
      ...bookcaseParts(wall, dark),
      ...windowParts(windowX, wall, dark),
      ...frameParts(size),
      ...rearParts(size),
    ])
  }, [rx, rz, wall, halfWidth, windowX, dark])
  useEffect(() => () => solid.dispose(), [solid])
  const edition = useWallPictureStore((state) => state.edition)
  useEffect(() => {
    if (edition !== null) reloadWallPictures(edition)
  }, [edition])

  return (
    <group>
      <mesh geometry={solid}>
        <meshStandardMaterial vertexColors roughness={0.7} />
      </mesh>
      <mesh position={[-halfWidth + 0.065, 1.85, BOARD_Z]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.4, 1.4]} />
        <meshStandardMaterial map={boardTexture()} roughness={0.6} />
      </mesh>
      {wallFramesFor(props).map(({ slot, x, z, yaw, width, height }) => (
        <mesh
          key={slot}
          position={[x + Math.sin(yaw) * 0.05, PICTURE_HEIGHT, z + Math.cos(yaw) * 0.05]}
          rotation={[0, yaw, 0]}
        >
          <planeGeometry args={[width, height]} />
          <meshStandardMaterial map={wallPictureTexture(slot)} roughness={0.6} />
        </mesh>
      ))}
      <WallClock position={[0, CLOCK_HEIGHT, wall]} dark={dark} />
      <mesh
        position={[0, 0.008, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[rx + 1.5, rz + 1.4, 1]}
        receiveShadow
      >
        <circleGeometry args={[1, 96]} />
        <meshStandardMaterial map={rugTexture(dark)} roughness={1} />
      </mesh>
    </group>
  )
}
