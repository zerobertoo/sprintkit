import {
  type BufferGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import { box, lathed, limb, type Point, painted, placed, rod, turned } from './geometry-parts.ts'

const CHROME = '#cfd3d9'
const BLACK = '#2b2b30'
const CHINA = '#f4f0e4'
const BRASS = '#c49a3f'
const TOP = 0.83
const AXIS_X = new Vector3(1, 0, 0)
const AXIS_Y = new Vector3(0, 1, 0)

function cylinder(radius: number, height: number, color: string, position: Point) {
  return painted(new CylinderGeometry(radius, radius, height, 28), color, placed(position))
}

/** A hollow mug with coffee in it, its handle toward `side`. */
function mugParts(x: number, z: number, color: string, side: number): BufferGeometry[] {
  return [
    lathed(
      [
        [0, 0],
        [0.042, 0],
        [0.05, 0.012],
        [0.052, 0.11],
        [0.044, 0.11],
        [0.042, 0.015],
        [0, 0.015],
      ],
      color,
      [x, TOP + 0.02, z],
    ),
    cylinder(0.043, 0.005, '#4a2c1c', [x, TOP + 0.11, z]),
    painted(
      new TorusGeometry(0.03, 0.009, 8, 20),
      color,
      placed([x + side * 0.058, TOP + 0.077, z]),
    ),
  ]
}

/** An office bean-to-cup machine: pick a drink on the front, press, take the cup. Faces +z. */
function coffeeMachineParts(x: number, accent: string): BufferGeometry[] {
  const steel = '#b9bec6'
  const body = '#33353c'
  return [
    box([0.4, 0.05, 0.4], [x, TOP + 0.025, 0.01], body, 0.015),
    box([0.4, 0.52, 0.2], [x, TOP + 0.31, -0.09], body, 0.035),
    ...[-0.165, 0.165].map((side) =>
      box([0.07, 0.25, 0.19], [x + side, TOP + 0.175, 0.1], body, 0.022),
    ),
    box([0.4, 0.27, 0.21], [x, TOP + 0.435, 0.1], body, 0.035),
    box([0.34, 0.215, 0.012], [x, TOP + 0.435, 0.21], steel, 0.004),
    box([0.26, 0.085, 0.008], [x, TOP + 0.48, 0.218], '#7fd0e0', 0.002),
    ...[-0.07, 0, 0.07].map((icon) =>
      box([0.035, 0.04, 0.004], [x + icon, TOP + 0.48, 0.224], '#f4fbfd', 0.002),
    ),
    painted(
      new CylinderGeometry(0.035, 0.035, 0.022, 24),
      '#4fbf78',
      turned([x, TOP + 0.375, 0.222], AXIS_X, Math.PI / 2),
    ),
    painted(new TorusGeometry(0.036, 0.007, 8, 24), CHROME, placed([x, TOP + 0.375, 0.232])),
    ...[-0.11, 0.11].map((side) =>
      painted(
        new SphereGeometry(0.017, 12, 8),
        accent,
        placed([x + side, TOP + 0.375, 0.215], [1, 1, 0.5]),
      ),
    ),
    box([0.1, 0.05, 0.09], [x, TOP + 0.285, 0.1], CHROME, 0.015),
    ...[-0.022, 0.022].map((spout) => cylinder(0.009, 0.035, body, [x + spout, TOP + 0.247, 0.12])),
    box([0.26, 0.02, 0.19], [x, TOP + 0.058, 0.11], CHROME, 0.006),
    ...[-0.07, -0.025, 0.025, 0.07].map((slot) =>
      box([0.018, 0.004, 0.13], [x + slot, TOP + 0.07, 0.11], '#4a4d55', 0.002),
    ),
    ...mugParts(x, 0.12, CHINA, 1),
    box([0.27, 0.085, 0.17], [x, TOP + 0.61, -0.08], '#6b4a34', 0.03),
    ...[-0.08, -0.04, 0, 0.04, 0.08].map((bean, index) =>
      painted(
        new SphereGeometry(0.018, 8, 6),
        '#3b2416',
        placed([x + bean, TOP + 0.652, -0.08 + (index % 2) * 0.03], [1, 0.7, 1.3]),
      ),
    ),
    box([0.29, 0.02, 0.19], [x, TOP + 0.665, -0.08], steel, 0.008),
  ]
}

/** What stands on the sideboard: the machine, a tray of mugs, cookies and the sugar jar. */
export function coffeeParts(accent: string): BufferGeometry[] {
  return [
    ...coffeeMachineParts(0.52, accent),
    box([0.52, 0.016, 0.32], [-0.1, TOP + 0.008, 0.02], '#8a5e3a', 0.006),
    ...[-1, 1].map((side) =>
      box([0.016, 0.028, 0.32], [-0.1 + side * 0.26, TOP + 0.02, 0.02], BRASS, 0.006),
    ),
    ...mugParts(-0.25, -0.03, CHINA, -1),
    ...mugParts(-0.1, 0.07, accent, 1),
    ...mugParts(0.05, -0.04, '#4f6a93', 1),
    lathed(
      [
        [0, 0],
        [0.07, 0],
        [0.11, 0.022],
        [0.1, 0.028],
        [0.065, 0.01],
        [0, 0.01],
      ],
      CHINA,
      [-0.49, TOP, 0.07],
    ),
    ...[
      [-0.52, 0.09],
      [-0.46, 0.08],
      [-0.49, 0.03],
    ].map(([x = 0, z = 0], index) =>
      cylinder(0.034, 0.016, '#c4894a', [x, TOP + 0.022 + (index === 2 ? 0.014 : 0), z]),
    ),
    lathed(
      [
        [0, 0],
        [0.06, 0],
        [0.078, 0.02],
        [0.078, 0.11],
        [0.062, 0.135],
        [0.068, 0.142],
        [0.03, 0.165],
        [0, 0.168],
      ],
      CHINA,
      [-0.68, TOP, -0.03],
    ),
    painted(
      new TorusGeometry(0.079, 0.006, 8, 32),
      accent,
      turned([-0.68, TOP + 0.07, -0.03], AXIS_X, Math.PI / 2),
    ),
    painted(new SphereGeometry(0.022, 12, 8), BRASS, placed([-0.68, TOP + 0.18, -0.03])),
  ]
}

/** A cupboard on turned legs, facing +z, 1.8 wide. */
export function sideboardParts(wood: string, panel: string): BufferGeometry[] {
  return [
    box([1.7, 0.6, 0.44], [0, 0.48, 0], wood, 0.02),
    box([1.82, 0.05, 0.52], [0, 0.805, 0], panel, 0.018),
    box([1.74, 0.025, 0.47], [0, 0.773, 0], wood, 0.008),
    box([1.74, 0.04, 0.47], [0, 0.17, 0], wood, 0.012),
    ...[-0.42, 0.42].flatMap((x) => [
      box([0.76, 0.12, 0.02], [x, 0.69, 0.225], panel, 0.008),
      limb([x - 0.06, 0.69, 0.255], [x + 0.06, 0.69, 0.255], 0.012, BRASS),
      box([0.76, 0.38, 0.02], [x, 0.405, 0.225], panel, 0.008),
      box([0.6, 0.25, 0.02], [x, 0.405, 0.232], wood, 0.008),
      painted(
        new SphereGeometry(0.022, 12, 8),
        BRASS,
        placed([x - Math.sign(x) * 0.31, 0.41, 0.25]),
      ),
    ]),
    ...[-0.77, 0.77].flatMap((x) =>
      [-0.15, 0.15].map((z) => rod([x, 0.16, z], [x * 1.02, 0, z * 1.1], 0.042, 0.022, wood)),
    ),
  ]
}

/** A water cooler with its ribbed bottle, taps and cup tube, facing +z. */
export function waterCoolerParts(): BufferGeometry[] {
  const shell = '#e4e6e8'
  const water = '#7fb6e0'
  const rib = '#5d9bcb'
  const cup = '#f7f7f2'
  return [
    box([0.4, 0.05, 0.42], [0, 0.025, 0], BLACK, 0.012),
    box([0.37, 0.94, 0.39], [0, 0.52, 0], shell, 0.05),
    box([0.39, 0.05, 0.41], [0, 0.99, 0], CHROME, 0.018),
    box([0.29, 0.31, 0.02], [0, 0.75, 0.19], BLACK, 0.008),
    ...[
      [-0.065, '#4f8fd0'],
      [0.065, '#d9534f'],
    ].flatMap(([offset, color]) => [
      box([0.05, 0.05, 0.055], [Number(offset), 0.85, 0.22], String(color), 0.012),
      cylinder(0.012, 0.05, CHROME, [Number(offset), 0.81, 0.232]),
    ]),
    box([0.29, 0.03, 0.1], [0, 0.6, 0.23], CHROME, 0.01),
    ...[-0.09, -0.03, 0.03, 0.09].map((slot) =>
      box([0.02, 0.006, 0.075], [slot, 0.617, 0.235], BLACK, 0.002),
    ),
    painted(new CylinderGeometry(0.038, 0.028, 0.08, 20), cup, placed([-0.065, 0.66, 0.23])),
    box([0.27, 0.34, 0.012], [0, 0.32, 0.197], '#d5d8dc', 0.004),
    lathed(
      [
        [0, 1.01],
        [0.06, 1.01],
        [0.06, 1.09],
        [0.16, 1.15],
        [0.17, 1.17],
        [0.17, 1.47],
        [0.155, 1.51],
        [0.08, 1.53],
        [0, 1.535],
      ],
      water,
      [0, 0, 0],
    ),
    ...[1.21, 1.32, 1.43].map((y) =>
      painted(new TorusGeometry(0.171, 0.009, 8, 36), rib, turned([0, y, 0], AXIS_X, Math.PI / 2)),
    ),
    painted(
      new CylinderGeometry(0.05, 0.05, 0.32, 20),
      CHROME,
      turned([0.24, 0.8, 0.02], AXIS_Y, 0),
    ),
    painted(new CylinderGeometry(0.044, 0.032, 0.09, 20), cup, placed([0.24, 0.6, 0.02])),
  ]
}
