import type { DrinkKind } from '@sprintkit/shared'
import {
  type BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  LatheGeometry,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  SplineCurve,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { AvatarAccessory } from '../../../../lib/avatar.ts'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { THROW_SHOULDER } from '../../../../lib/table-pov/throw-motion.ts'
import { accessoryParts } from './accessory-geometry.ts'
import { chairParts } from './chair-geometry.ts'
import { drinkParts } from './drink-geometry.ts'
import { limb, merged, painted, placed, shade, turned } from './geometry-parts.ts'

export const HEAD_HEIGHT = 1.28

const TROUSERS = '#3a4152'
const SHOES = '#2a2118'
const COLLAR = '#f1ede1'

// rounded shoulders and hips
const TORSO_PROFILE = new SplineCurve(
  (
    [
      [0, 0],
      [0.15, 0.004],
      [0.2, 0.05],
      [0.2, 0.17],
      [0.215, 0.3],
      [0.232, 0.41],
      [0.21, 0.5],
      [0.14, 0.565],
      [0.07, 0.59],
      [0, 0.595],
    ] as const
  ).map(([x, y]) => new Vector2(x, y)),
).getPoints(48)

const ARM_RADIUS = 0.048
// Just enough for the forearm to lie on the rail.
const FOREARM_HEIGHT = TABLE_HEIGHT + 0.125
// Far enough in from the rail's bevel for the stand to rest on the felt, even where the oval bends most.
export const CARD_STAND_DEPTH = 0.5

/** Both arms, bent at the elbow with the forearms on the rail, each ending in a plain mitten. */
function armParts(color: string, sides: readonly number[]): BufferGeometry[] {
  return sides.flatMap((side) => {
    const path = new CatmullRomCurve3(
      (
        [
          [0.15, 1, -0.08],
          [0.245, 0.975, -0.075],
          [0.295, 0.9, -0.05],
          [0.29, FOREARM_HEIGHT, 0.03],
          [0.235, FOREARM_HEIGHT, 0.13],
          [0.18, FOREARM_HEIGHT, 0.215],
        ] as const
      ).map(([x, y, z]) => new Vector3(side * x, y, z)),
      false,
      'centripetal',
    )
    const wrist = path.getPoint(1)
    const cuffAt = path.getPointAt(0.86)
    const along = path.getTangentAt(0.86)
    const cuff = new Matrix4().compose(
      cuffAt,
      new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), along),
      new Vector3(1, 1, 1),
    )
    return [
      painted(new TorusGeometry(ARM_RADIUS, 0.007, 8, 20), shade(color, 0.7), cuff),
      painted(new TubeGeometry(path, 40, ARM_RADIUS, 16, false), color),
      painted(new SphereGeometry(ARM_RADIUS, 16, 12), color, placed(wrist.toArray())),
      painted(
        new SphereGeometry(1, 20, 14),
        color,
        new Matrix4()
          .makeRotationY(-side * 0.4)
          .scale(new Vector3(0.056, 0.04, 0.074))
          .setPosition(side * 0.157, FOREARM_HEIGHT - 0.007, 0.265),
      ),
      limb(
        [side * 0.125, FOREARM_HEIGHT - 0.007, 0.23],
        [side * 0.092, FOREARM_HEIGHT - 0.015, 0.28],
        0.019,
        color,
      ),
    ]
  })
}

/** The wooden stand that holds the cards of someone still choosing. */
function cardStandParts(): BufferGeometry[] {
  return [
    painted(
      new RoundedBoxGeometry(0.27, 0.03, 0.07, 3, 0.012),
      '#8a5e3a',
      placed([0, TABLE_HEIGHT + 0.015, CARD_STAND_DEPTH]),
    ),
    painted(
      new RoundedBoxGeometry(0.25, 0.018, 0.018, 3, 0.008),
      '#a5754b',
      placed([0, TABLE_HEIGHT + 0.035, CARD_STAND_DEPTH + 0.025]),
    ),
  ]
}

/** Chair, legs, torso and arms of one seated person, in the seat's own space. */
export function bodyGeometry(
  bodyColor: string,
  thinking: boolean,
  dark: boolean,
  drink: DrinkKind,
  // which hand's side the drink stands on
  drinkSide: -1 | 1,
  // while they throw, that arm is a part of its own
  throwing = false,
): BufferGeometry {
  const legs = [-1, 1].flatMap((side) => [
    limb([side * 0.11, 0.53, -0.05], [side * 0.13, 0.53, 0.3], 0.08, TROUSERS),
    limb([side * 0.13, 0.53, 0.3], [side * 0.13, 0.08, 0.32], 0.065, TROUSERS),
    painted(
      new SphereGeometry(1, 16, 12),
      SHOES,
      placed([side * 0.132, 0.047, 0.37], [0.072, 0.047, 0.125]),
    ),
  ])
  return merged([
    painted(new LatheGeometry(TORSO_PROFILE, 48), bodyColor, placed([0, 0.5, -0.08], [1, 1, 0.74])),
    painted(
      new TorusGeometry(0.085, 0.022, 8, 24),
      COLLAR,
      turned([0, 1.075, -0.08], new Vector3(1, 0, 0), Math.PI / 2),
    ),
    painted(
      new TorusGeometry(0.198, 0.017, 8, 48),
      shade(bodyColor, 0.7),
      new Matrix4()
        .makeScale(1, 1, 0.74)
        .multiply(turned([0, 0, 0], new Vector3(1, 0, 0), Math.PI / 2))
        .setPosition(0, 0.56, -0.08),
    ),
    ...[0.99, 0.91, 0.83].map((y) =>
      painted(
        new SphereGeometry(0.014, 10, 8),
        COLLAR,
        placed([0, y, -0.08 + (y > 0.95 ? 0.14 : y > 0.87 ? 0.172 : 0.168)]),
      ),
    ),
    painted(new CylinderGeometry(0.06, 0.07, 0.1, 16), bodyColor, placed([0, 1.1, -0.08])),
    ...armParts(bodyColor, throwing ? [1] : [-1, 1]),
    ...legs,
    ...chairParts(dark),
    ...(thinking ? cardStandParts() : []),
    ...drinkParts(
      drink,
      [drinkSide * 0.3, TABLE_HEIGHT, CARD_STAND_DEPTH],
      dark ? '#c9c2b0' : '#f1ede1',
    ),
  ])
}

/** The throwing arm alone, centred on its shoulder so it can swing. */
export function throwingArmGeometry(bodyColor: string): BufferGeometry {
  const [x, y, z] = THROW_SHOULDER
  return merged(armParts(bodyColor, [-1])).translate(-x, -y, -z)
}

/** Head and accessory, centred on the neck pivot so it can turn on its own. */
export function headGeometry(bodyColor: string, accessory: AvatarAccessory): BufferGeometry {
  return merged([
    painted(new SphereGeometry(0.2, 32, 24), bodyColor, placed([0, 0, 0], [1, 1.06, 1])),
    ...[-1, 1].map((side) =>
      painted(
        new SphereGeometry(0.038, 14, 10),
        shade(bodyColor, 0.85),
        placed([side * 0.196, -0.012, -0.012], [0.5, 1, 0.8]),
      ),
    ),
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
