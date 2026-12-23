import { type BufferGeometry, Euler, Matrix4, SphereGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { lathed, type Point, painted, placed, rod } from './geometry-parts.ts'

const CHAIR = {
  light: { wood: '#83593a', cushion: '#9c4f48' },
  dark: { wood: '#4a3222', cushion: '#5b2f30' },
} as const
// The back leans away from the person.
const BACK_TILT = -0.16
const BRASS = '#c49a3f'

/** A brass tack on the face of the leaning back, which looks away from the table. */
function tack(x: number, y: number): BufferGeometry {
  const z = -0.335 - 0.037 + (y - 0.93) * BACK_TILT
  return painted(new SphereGeometry(0.011, 8, 6), BRASS, placed([x, y, z]))
}

function slat(size: Point, position: Point, color: string, radius: number): BufferGeometry {
  return painted(
    new RoundedBoxGeometry(...size, 3, radius),
    color,
    new Matrix4().makeRotationFromEuler(new Euler(BACK_TILT, 0, 0)).setPosition(...position),
  )
}

export function chairParts(dark: boolean): BufferGeometry[] {
  const { wood, cushion } = dark ? CHAIR.dark : CHAIR.light
  return [
    lathed(
      [
        [0, -0.035],
        [0.27, -0.035],
        [0.3, -0.015],
        [0.3, 0.005],
        [0.27, 0.035],
        [0.16, 0.052],
        [0, 0.055],
      ],
      cushion,
      [0, 0.445, -0.05],
    ),
    lathed(
      [
        [0, -0.03],
        [0.29, -0.03],
        [0.305, 0],
        [0.29, 0.015],
        [0, 0.015],
      ],
      wood,
      [0, 0.4, -0.05],
    ),
    ...[-1, 1].flatMap((side) => [
      rod([side * 0.23, 0.42, -0.25], [side * 0.26, 1.16, -0.37], 0.026, 0.032, wood),
      painted(new SphereGeometry(0.036, 14, 10), wood, placed([side * 0.261, 1.17, -0.372])),
    ]),
    slat([0.45, 0.34, 0.07], [0, 0.93, -0.335], cushion, 0.033),
    slat([0.52, 0.05, 0.045], [0, 1.125, -0.367], wood, 0.02),
    slat([0.49, 0.04, 0.035], [0, 0.72, -0.3], wood, 0.015),
    painted(
      new TorusGeometry(0.4, 0.024, 8, 24, 1.1),
      wood,
      new Matrix4()
        .makeRotationFromEuler(new Euler(BACK_TILT, 0, Math.PI / 2 - 0.55))
        .setPosition(0, 0.79, -0.316),
    ),
    ...[-0.18, -0.09, 0, 0.09, 0.18].flatMap((x) => [tack(x, 0.78), tack(x, 1.08)]),
    ...[-1, 1].map((x) =>
      rod([x * 0.228, 0.15, -0.248], [x * 0.228, 0.15, 0.148], 0.012, 0.012, wood),
    ),
    rod([-0.228, 0.15, -0.05], [0.228, 0.15, -0.05], 0.012, 0.012, wood),
    ...[-1, 1].flatMap((x) =>
      [-1, 1].map((z) =>
        rod(
          [x * 0.19, 0.39, z * 0.16 - 0.05],
          [x * 0.25, 0.01, z * 0.23 - 0.05],
          0.03,
          0.018,
          wood,
        ),
      ),
    ),
  ]
}
