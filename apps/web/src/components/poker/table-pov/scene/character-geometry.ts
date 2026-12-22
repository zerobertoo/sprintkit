import {
  type BufferGeometry,
  CylinderGeometry,
  LatheGeometry,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'
import type { AvatarAccessory } from '../../../../lib/avatar.ts'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { createGpuCache } from '../../../../lib/table-pov/gpu-cache.ts'
import { accessoryParts } from './accessory-geometry.ts'
import { limb, merged, type Point, painted, placed, turned } from './geometry-parts.ts'

export const HEAD_HEIGHT = 1.28

const UP = new Vector3(0, 1, 0)
const HAND_HEIGHT = TABLE_HEIGHT + 0.06
const TROUSERS = '#3a4152'
const CHAIR = {
  light: { wood: '#83593a', cushion: '#9c4f48' },
  dark: { wood: '#4a3222', cushion: '#5b2f30' },
} as const

function chairParts(dark: boolean): BufferGeometry[] {
  const { wood, cushion } = dark ? CHAIR.dark : CHAIR.light
  return [
    painted(new CylinderGeometry(0.3, 0.28, 0.08, 24), cushion, placed([0, 0.45, -0.05])),
    ...[-1, 1].map((side) =>
      limb([side * 0.24, 0.45, -0.22], [side * 0.27, 1.14, -0.34], 0.028, wood),
    ),
    limb([-0.25, 0.82, -0.33], [0.25, 0.82, -0.33], 0.022, wood),
    limb([-0.25, 0.98, -0.33], [0.25, 0.98, -0.33], 0.022, wood),
    limb([-0.25, 1.13, -0.33], [0.25, 1.13, -0.33], 0.042, wood),
    ...[-1, 1].flatMap((x) =>
      [-1, 1].map((z) =>
        limb([x * 0.18, 0.42, z * 0.16 - 0.05], [x * 0.24, 0.02, z * 0.22 - 0.05], 0.025, wood),
      ),
    ),
  ]
}

function handParts(position: Point, side: number, color: string): BufferGeometry[] {
  const hand = turned(position, UP, -side * 0.45)
  const fingers = [-1.5, -0.5, 0.5, 1.5].map((finger) =>
    limb([finger * 0.027, 0, 0.035], [finger * 0.03, -0.012, 0.095], 0.014, color),
  )
  const thumb = limb([-side * 0.05, 0, -0.01], [-side * 0.095, -0.008, 0.045], 0.017, color)
  const palm = painted(new SphereGeometry(0.062, 14, 10), color, placed([0, 0, 0], [1, 0.55, 1.05]))
  return [palm, thumb, ...fingers].map((part) => part.applyMatrix4(hand))
}

const viewerHands = createGpuCache<BufferGeometry>()

/** One of the viewer's own hands with its forearm, centred on the palm, fingers toward +z. */
export function viewerHandGeometry(bodyColor: string, side: number): BufferGeometry {
  const key = `${bodyColor}:${side}`
  return viewerHands.get(key, () =>
    merged([
      ...handParts([0, 0, 0], side, bodyColor),
      limb([0, 0, -0.04], [side * 0.14, -0.02, -0.4], 0.05, bodyColor),
    ]),
  )
}

const TORSO_PROFILE = [
  [0, 0],
  [0.19, 0],
  [0.175, 0.14],
  [0.215, 0.34],
  [0.235, 0.45],
  [0.17, 0.54],
  [0.07, 0.58],
  [0, 0.585],
].map(([x = 0, y = 0]) => new Vector2(x, y))

/** Chair, legs, torso, arms and hands of one seated person, in the seat's own space. */
export function bodyGeometry(bodyColor: string, thinking: boolean, dark: boolean): BufferGeometry {
  const arms = [-1, 1].flatMap((side) => {
    const elbow: Point = [side * 0.33, HAND_HEIGHT + 0.02, 0.12]
    const hand: Point = thinking
      ? [side * 0.11, TABLE_HEIGHT + 0.11, 0.4]
      : [side * 0.13, HAND_HEIGHT, 0.43]
    return [
      limb([side * 0.22, 0.95, -0.06], elbow, 0.064, bodyColor),
      limb(elbow, hand, 0.048, bodyColor),
      ...handParts(hand, side, bodyColor),
    ]
  })
  const legs = [-1, 1].flatMap((side) => [
    limb([side * 0.11, 0.53, -0.05], [side * 0.13, 0.53, 0.3], 0.08, TROUSERS),
    limb([side * 0.13, 0.53, 0.3], [side * 0.13, 0.05, 0.32], 0.065, TROUSERS),
  ])
  return merged([
    painted(new LatheGeometry(TORSO_PROFILE, 24), bodyColor, placed([0, 0.5, -0.08], [1, 1, 0.68])),
    painted(
      new TorusGeometry(0.085, 0.022, 8, 24),
      '#f1ede1',
      turned([0, 1.075, -0.08], new Vector3(1, 0, 0), Math.PI / 2),
    ),
    painted(new CylinderGeometry(0.06, 0.07, 0.1, 16), bodyColor, placed([0, 1.1, -0.08])),
    ...arms,
    ...legs,
    ...chairParts(dark),
  ])
}

/** Head and accessory, centred on the neck pivot so it can turn on its own. */
export function headGeometry(bodyColor: string, accessory: AvatarAccessory): BufferGeometry {
  return merged([
    painted(new SphereGeometry(0.2, 32, 24), bodyColor, placed([0, 0, 0], [1, 1.06, 1])),
    ...accessoryParts(accessory, bodyColor),
  ])
}

// A patch of the head, just outside it, where the face is painted.
export const faceGeometry = new SphereGeometry(
  0.2025,
  24,
  18,
  Math.PI / 2 - 0.85,
  1.7,
  Math.PI / 2 - 0.8,
  1.6,
).applyMatrix4(placed([0, 0, 0], [1, 1.06, 1]))

export const heldCardsGeometry = merged(
  [-1, 0, 1].map((slot) =>
    new PlaneGeometry(0.12, 0.175).applyMatrix4(
      turned(
        [slot * 0.065, -Math.abs(slot) * 0.012, slot * 0.004],
        new Vector3(0, 0, 1),
        -slot * 0.22,
      ),
    ),
  ),
)
