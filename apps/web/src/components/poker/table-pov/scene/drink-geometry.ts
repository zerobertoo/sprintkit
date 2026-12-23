import type { DrinkKind } from '@sprintkit/shared'
import { type BufferGeometry, CylinderGeometry, Matrix4, TorusGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { lathed, type Point, painted, placed, rod, turned } from './geometry-parts.ts'

const SILVER = '#c9ccd2'
const COASTER_HEIGHT = 0.008

function disc(radius: number, height: number, color: string, position: Point): BufferGeometry {
  return painted(new CylinderGeometry(radius, radius, height, 28), color, placed(position))
}

function handle(radius: number, tube: number, color: string, position: Point): BufferGeometry {
  return painted(new TorusGeometry(radius, tube, 8, 20), color, placed(position))
}

function coffee(x: number, y: number, z: number, mug: string): BufferGeometry[] {
  return [
    lathed(
      [
        [0, 0],
        [0.034, 0],
        [0.038, 0.012],
        [0.04, 0.085],
        [0.034, 0.085],
        [0.032, 0.02],
        [0, 0.02],
      ],
      mug,
      [x, y, z],
    ),
    disc(0.033, 0.004, '#4a2c1c', [x, y + 0.07, z]),
    disc(0.0407, 0.012, '#c0473a', [x, y + 0.042, z]),
    disc(0.0406, 0.004, '#c49a3f', [x, y + 0.054, z]),
    handle(0.022, 0.007, mug, [x + 0.044, y + 0.044, z]),
  ]
}

function tea(x: number, y: number, z: number): BufferGeometry[] {
  const cup = '#7fa89a'
  const string = '#f4efe2'
  return [
    lathed(
      [
        [0, 0],
        [0.026, 0],
        [0.046, 0.022],
        [0.052, 0.056],
        [0.046, 0.056],
        [0.04, 0.026],
        [0, 0.012],
      ],
      cup,
      [x, y, z],
    ),
    disc(0.046, 0.004, '#b8641f', [x, y + 0.046, z]),
    handle(0.018, 0.006, cup, [x + 0.058, y + 0.034, z]),
    rod([x, y + 0.048, z + 0.01], [x, y + 0.058, z + 0.054], 0.0025, 0.0025, string),
    rod([x, y + 0.058, z + 0.054], [x, y + 0.026, z + 0.058], 0.0025, 0.0025, string),
    painted(
      new RoundedBoxGeometry(0.028, 0.032, 0.006, 2, 0.002),
      '#c0473a',
      placed([x, y + 0.012, z + 0.06]),
    ),
  ]
}

function water(x: number, y: number, z: number): BufferGeometry[] {
  return [
    lathed(
      [
        [0, 0],
        [0.038, 0],
        [0.042, 0.012],
        [0.038, 0.03],
        [0.042, 0.05],
        [0.042, 0.12],
        [0.028, 0.15],
        [0.016, 0.163],
        [0.016, 0.178],
        [0, 0.178],
      ],
      '#bfe3f2',
      [x, y, z],
    ),
    disc(0.0435, 0.042, '#2f74b5', [x, y + 0.086, z]),
    disc(0.0438, 0.007, '#f4f8fb', [x, y + 0.092, z]),
    ...[0.018, 0.04, 0.115].map((height) => disc(0.043, 0.004, '#9fd0e6', [x, y + height, z])),
    disc(0.019, 0.018, '#2f74b5', [x, y + 0.186, z]),
  ]
}

function juice(x: number, y: number, z: number): BufferGeometry[] {
  const slice = (radius: number, height: number, color: string) =>
    painted(
      new CylinderGeometry(radius, radius, height, 24),
      color,
      turned([x - 0.044, y + 0.13, z], new Vector3(1, 0, 0), Math.PI / 2),
    )
  return [
    lathed(
      [
        [0, 0],
        [0.033, 0],
        [0.043, 0.112],
        [0, 0.112],
      ],
      '#f29a2e',
      [x, y, z],
    ),
    lathed(
      [
        [0.043, 0.112],
        [0.046, 0.132],
        [0.043, 0.132],
        [0.04, 0.112],
      ],
      '#e6f1f4',
      [x, y, z],
    ),
    rod([x - 0.008, y + 0.1, z], [x + 0.038, y + 0.19, z], 0.006, 0.006, '#d8483c'),
    slice(0.036, 0.01, '#ffc247'),
    slice(0.026, 0.012, '#ffe08a'),
  ]
}

function energy(x: number, y: number, z: number): BufferGeometry[] {
  return [
    lathed(
      [
        [0, 0],
        [0.028, 0],
        [0.034, 0.01],
        [0.034, 0.14],
        [0.027, 0.152],
        [0, 0.152],
      ],
      '#2a2f3a',
      [x, y, z],
    ),
    disc(0.0352, 0.062, '#b7e238', [x, y + 0.075, z]),
    ...[0.018, 0.132].map((height) => disc(0.0348, 0.006, SILVER, [x, y + height, z])),
    // a lightning bolt on the side that faces out, whichever way the seat is turned
    ...[0, 1, 2, 3].flatMap((quarter) => {
      const yaw = (quarter * Math.PI) / 2
      const stroke = (dx: number, dy: number) =>
        painted(
          new RoundedBoxGeometry(0.009, 0.03, 0.003, 1, 0.001),
          '#2a2f3a',
          new Matrix4()
            .makeTranslation(x, y + 0.075 + dy, z)
            .multiply(new Matrix4().makeRotationY(yaw))
            .multiply(new Matrix4().makeTranslation(dx, 0, 0.0352))
            .multiply(new Matrix4().makeRotationZ(-0.5)),
        )
      return [stroke(0.004, 0.012), stroke(-0.004, -0.012)]
    }),
    disc(0.029, 0.006, SILVER, [x, y + 0.153, z]),
    painted(
      new RoundedBoxGeometry(0.014, 0.004, 0.026, 2, 0.0015),
      SILVER,
      placed([x, y + 0.158, z + 0.006]),
    ),
  ]
}

function mate(x: number, y: number, z: number): BufferGeometry[] {
  const rim = new Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y + 0.113, z)
  return [
    lathed(
      [
        [0, 0],
        [0.028, 0],
        [0.052, 0.028],
        [0.056, 0.055],
        [0.04, 0.09],
        [0.042, 0.112],
        [0, 0.112],
      ],
      '#7a4a26',
      [x, y, z],
    ),
    painted(new TorusGeometry(0.042, 0.007, 10, 28), SILVER, rim),
    disc(0.036, 0.006, '#6f8f37', [x, y + 0.115, z]),
    rod([x - 0.012, y + 0.11, z], [x + 0.03, y + 0.19, z], 0.006, 0.006, SILVER),
    rod([x + 0.03, y + 0.19, z], [x + 0.052, y + 0.2, z], 0.006, 0.008, SILVER),
  ]
}

const SERVINGS = { coffee, tea, water, juice, energy, mate }

/**
 * A drink and what it rests on, standing on a surface.
 *
 * @param drink - what to serve; `none` leaves the spot empty
 * @param position - where on the surface it stands
 * @param mug - the colour of the coffee mug, which follows the theme
 */
export function drinkParts(drink: DrinkKind, position: Point, mug: string): BufferGeometry[] {
  if (drink === 'none') return []
  const [x, y, z] = position
  const rest =
    drink === 'tea'
      ? lathed(
          [
            [0, 0],
            [0.05, 0],
            [0.074, 0.012],
            [0.07, 0.016],
            [0.048, COASTER_HEIGHT],
            [0, COASTER_HEIGHT],
          ],
          '#e8ddc8',
          position,
        )
      : disc(0.052, COASTER_HEIGHT, '#6b4a32', [x, y + COASTER_HEIGHT / 2, z])
  return [rest, ...SERVINGS[drink](x, y + COASTER_HEIGHT, z, mug)]
}
