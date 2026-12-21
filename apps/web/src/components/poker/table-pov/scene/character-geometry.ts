import {
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { AVATAR_ACCESSORY, type AvatarAccessory } from '../../../../lib/avatar.ts'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'

export const HEAD_HEIGHT = 1.28

const UP = new Vector3(0, 1, 0)
const HAND_HEIGHT = TABLE_HEIGHT + 0.06
const TROUSERS = '#3a4152'
const CHAIR = {
  light: { wood: '#83593a', cushion: '#9c4f48' },
  dark: { wood: '#4a3222', cushion: '#5b2f30' },
} as const
const HAIR = ['#2b1d14', '#6b4226', '#b8863b', '#1c1c22', '#8c3b2a']

type Point = [number, number, number]

// Every part of a character is painted per vertex and merged, so a person costs a handful of draw calls.
function painted(geometry: BufferGeometry, color: string, matrix?: Matrix4): BufferGeometry {
  if (matrix) geometry.applyMatrix4(matrix)
  const { r, g, b } = new Color(color)
  const count = geometry.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  for (let vertex = 0; vertex < count; vertex += 1) colors.set([r, g, b], vertex * 3)
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

function placed(position: Point, scale: Point = [1, 1, 1]): Matrix4 {
  return new Matrix4().compose(new Vector3(...position), new Quaternion(), new Vector3(...scale))
}

function turned(position: Point, axis: Vector3, angle: number): Matrix4 {
  return new Matrix4().compose(
    new Vector3(...position),
    new Quaternion().setFromAxisAngle(axis, angle),
    new Vector3(1, 1, 1),
  )
}

function limb(from: Point, to: Point, radius: number, color: string): BufferGeometry {
  const start = new Vector3(...from)
  const direction = new Vector3(...to).sub(start)
  const length = direction.length()
  const turn = new Quaternion().setFromUnitVectors(UP, direction.clone().normalize())
  const middle = start.addScaledVector(direction, 0.5)
  return painted(
    new CapsuleGeometry(radius, length, 4, 10),
    color,
    new Matrix4().compose(middle, turn, new Vector3(1, 1, 1)),
  )
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  return whole
}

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

const viewerHands = new Map<string, BufferGeometry>()

/** One of the viewer's own hands with its forearm, centred on the palm, fingers toward +z. */
export function viewerHandGeometry(bodyColor: string, side: number): BufferGeometry {
  const key = `${bodyColor}:${side}`
  const known = viewerHands.get(key)
  if (known) return known
  const geometry = merged([
    ...handParts([0, 0, 0], side, bodyColor),
    limb([0, 0, -0.04], [side * 0.14, -0.02, -0.4], 0.05, bodyColor),
  ])
  viewerHands.set(key, geometry)
  return geometry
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

function accessoryParts(accessory: AvatarAccessory, bodyColor: string): BufferGeometry[] {
  const depth = new Vector3(0, 0, 1)
  const across = new Vector3(1, 0, 0)
  if (accessory === AVATAR_ACCESSORY.headphones) {
    return [
      painted(new TorusGeometry(0.215, 0.018, 8, 32, Math.PI), '#1d1d1f'),
      ...[-1, 1].map((side) =>
        painted(
          new CylinderGeometry(0.065, 0.065, 0.05, 20),
          '#26262a',
          turned([side * 0.212, 0, 0], depth, Math.PI / 2),
        ),
      ),
    ]
  }
  if (accessory === AVATAR_ACCESSORY.glasses) {
    return [
      ...[-1, 1].map((side) =>
        painted(
          new TorusGeometry(0.055, 0.008, 8, 24),
          '#2a2118',
          placed([side * 0.075, 0.03, 0.218]),
        ),
      ),
      painted(new BoxGeometry(0.045, 0.008, 0.008), '#2a2118', placed([0, 0.03, 0.218])),
    ]
  }
  if (accessory === AVATAR_ACCESSORY.cap) {
    const tilt = new Matrix4().makeRotationX(-0.12).setPosition(0, 0.07, 0)
    return [
      painted(new SphereGeometry(0.212, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.4), bodyColor),
      painted(
        new SphereGeometry(0.13, 20, 10),
        bodyColor,
        placed([0, 0.085, 0.19], [1, 0.12, 0.8]),
      ),
    ].map((part) => part.applyMatrix4(tilt))
  }
  if (accessory === AVATAR_ACCESSORY.hair) {
    const color = HAIR[bodyColor.charCodeAt(1) % HAIR.length] ?? '#2b1d14'
    const tilt = turned([0, 0.02, -0.015], across, -0.45)
    return [
      painted(new SphereGeometry(0.222, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2.5), color),
      painted(new SphereGeometry(0.075, 16, 12), color, placed([0.02, 0.23, 0])),
    ].map((part) => part.applyMatrix4(tilt))
  }
  return []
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
