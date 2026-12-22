import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import { AVATAR_ACCESSORY, type AvatarAccessory } from '../../../../lib/avatar.ts'
import { limb, painted, placed, turned } from './geometry-parts.ts'

const HAIR = ['#2b1d14', '#6b4226', '#b8863b', '#1c1c22', '#8c3b2a']
const FRAME = '#2a2118'

function headphonesParts(): BufferGeometry[] {
  const depth = new Vector3(0, 0, 1)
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

function glassesParts(): BufferGeometry[] {
  // each rim follows the curve of the head
  const rim = (side: number) =>
    new Matrix4()
      .makeRotationFromEuler(new Euler(-0.18, side * 0.36, 0, 'YXZ'))
      .setPosition(side * 0.076, 0.04, 0.203)
  return [
    ...[-1, 1].flatMap((side) => [
      painted(new TorusGeometry(0.052, 0.0065, 8, 32), FRAME, rim(side)),
      limb([side * 0.128, 0.052, 0.176], [side * 0.196, 0.048, 0.075], 0.006, FRAME),
      limb([side * 0.196, 0.048, 0.075], [side * 0.205, 0.03, -0.02], 0.006, FRAME),
    ]),
    limb([-0.028, 0.048, 0.215], [0.028, 0.048, 0.215], 0.005, FRAME),
  ]
}

function capParts(bodyColor: string): BufferGeometry[] {
  const shade = (factor: number) => `#${new Color(bodyColor).multiplyScalar(factor).getHexString()}`
  const crown = shade(0.45)
  const trim = shade(0.22)
  const tilt = turned([0, 0.012, -0.004], new Vector3(1, 0, 0), -0.3)
  return [
    painted(
      new SphereGeometry(0.214, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2.35),
      crown,
      placed([0, 0, 0], [1.045, 1.13, 1.045]),
    ),
    painted(new SphereGeometry(0.024, 14, 10), trim, placed([0, 0.243, 0])),
    painted(
      new CylinderGeometry(0.15, 0.15, 0.018, 36, 1, false, -Math.PI / 2, Math.PI),
      trim,
      turned([0, 0.062, 0.168], new Vector3(1, 0, 0), 0.34).scale(new Vector3(1, 1, 0.95)),
    ),
  ].map((part) => part.applyMatrix4(tilt))
}

// A shell over the head whose lower edge follows a hairline: fringe in front, nape behind.
function hairShell(): BufferGeometry {
  const around = 72
  const down = 24
  const positions: number[] = []
  const indices: number[] = []
  for (let ring = 0; ring <= down; ring += 1) {
    const depth = ring / down
    for (let step = 0; step <= around; step += 1) {
      const angle = (step / around) * Math.PI * 2
      const back = (1 - Math.cos(angle)) / 2
      const sweep = Math.max(0, Math.cos(angle)) * 0.16 * Math.sin(angle * 2.2)
      const polar = depth * (0.74 + 1.42 * back ** 0.85 + sweep)
      const radius = 0.216 - 0.012 * depth ** 6
      positions.push(
        radius * Math.sin(polar) * Math.sin(angle),
        radius * Math.cos(polar) * 1.09,
        radius * Math.sin(polar) * Math.cos(angle) - 0.004,
      )
    }
  }
  for (let ring = 0; ring < down; ring += 1) {
    for (let step = 0; step < around; step += 1) {
      const here = ring * (around + 1) + step
      const below = here + around + 1
      indices.push(here, below, here + 1, here + 1, below, below + 1)
    }
  }
  const shell = new BufferGeometry()
  shell.setAttribute('position', new Float32BufferAttribute(positions, 3))
  // unused, but merging needs the same attributes on every part
  shell.setAttribute(
    'uv',
    new Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2),
  )
  shell.setIndex(indices)
  shell.computeVertexNormals()
  return shell
}

function hairParts(bodyColor: string): BufferGeometry[] {
  const color = HAIR[bodyColor.charCodeAt(1) % HAIR.length] ?? '#2b1d14'
  const withBun = bodyColor.charCodeAt(2) % 2 === 0
  return [
    painted(hairShell(), color),
    ...(withBun
      ? [painted(new SphereGeometry(0.075, 24, 16), color, placed([0, 0.232, -0.1]))]
      : []),
  ]
}

export function accessoryParts(accessory: AvatarAccessory, bodyColor: string): BufferGeometry[] {
  if (accessory === AVATAR_ACCESSORY.headphones) return headphonesParts()
  if (accessory === AVATAR_ACCESSORY.glasses) return glassesParts()
  if (accessory === AVATAR_ACCESSORY.cap) return capParts(bodyColor)
  if (accessory === AVATAR_ACCESSORY.hair) return hairParts(bodyColor)
  return []
}
