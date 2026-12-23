import {
  type BufferGeometry,
  Color,
  MathUtils,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import { box, type Point, painted, placed, rod, surface, turned } from './geometry-parts.ts'

export const WINDOW_HEIGHT = 2.05
export const GLASS = { width: 2.3, height: 1.7 } as const

const BRASS = '#c49a3f'
const TOP = 3.04
const HEM = 1.2
const TIE = 1.85
const PLEATS = 5
const AXIS_Y = new Vector3(0, 1, 0)

/** One side of the curtain: pleated, and gathered toward the wall by its tie. */
function curtain(center: number, outward: number, depth: number, cloth: string): BufferGeometry {
  const base = new Color(cloth)
  const at = (v: number) => {
    const y = MathUtils.lerp(TOP, HEM, v)
    const gather = Math.exp(-(((y - TIE) / 0.3) ** 2))
    const width = 0.46 - 0.24 * gather + (y < TIE ? 0.04 * (1 - gather) : 0)
    return { y, gather, width, middle: center + outward * (1.3 + 0.09 * gather) }
  }
  return surface(
    PLEATS * 8,
    30,
    (u, v) => {
      const { y, gather, width, middle } = at(v)
      const fold = Math.cos(u * PLEATS * Math.PI * 2) * 0.045 * (1 - gather * 0.6)
      return [middle + (u - 0.5) * width, y, depth + fold]
    },
    // the valleys are darker, so the pleats read even under flat light
    (u) =>
      base.clone().multiplyScalar(0.82 + 0.18 * (0.5 + 0.5 * Math.cos(u * PLEATS * Math.PI * 2))),
  )
}

/** A strap around the gathered cloth, buttoned and hooked to the wall. */
function tieback(x: number, outward: number, depth: number, wall: number): BufferGeometry[] {
  const hook: Point = [x + outward * 0.19, TIE + 0.03, wall]
  return [
    box([0.26, 0.055, 0.085], [x, TIE, depth], BRASS, 0.025),
    painted(new SphereGeometry(0.022, 12, 8), '#e2c272', placed([x, TIE, depth + 0.045])),
    rod([x + outward * 0.12, TIE, depth - 0.02], hook, 0.008, 0.008, BRASS),
    painted(new SphereGeometry(0.024, 12, 8), BRASS, placed(hook)),
  ]
}

/** Casing, mullions, sill, rod and curtains of one window on the wall ahead. */
function oneWindow(center: number, wall: number, trim: string, cloth: string): BufferGeometry[] {
  const { width, height } = GLASS
  const depth = wall + 0.25
  const casing = (size: Point, x: number, y: number) =>
    box(size, [center + x, WINDOW_HEIGHT + y, wall + 0.035], trim, 0.018)
  const mullion = (size: Point, x: number, y: number) =>
    box(size, [center + x, WINDOW_HEIGHT + y, wall + 0.02], trim, 0.006)

  return [
    ...[-1, 1].map((side) => casing([0.11, height + 0.12, 0.07], side * (width / 2 + 0.03), 0)),
    casing([width + 0.3, 0.13, 0.09], 0, height / 2 + 0.05),
    mullion([0.06, height, 0.035], 0, 0),
    mullion([width, 0.045, 0.035], 0, 0.36),
    ...[-1, 1].map((side) => mullion([0.025, height, 0.02], side * (width / 4), 0)),
    box([width + 0.32, 0.07, 0.19], [center, 1.14, wall + 0.095], trim, 0.025),
    box([width + 0.16, 0.08, 0.05], [center, 1.08, wall + 0.04], trim, 0.012),
    rod([center - 1.62, 3.07, depth], [center + 1.62, 3.07, depth], 0.022, 0.022, BRASS),
    ...[-1, 1].flatMap((side) => [
      painted(new SphereGeometry(0.05, 16, 12), BRASS, placed([center + side * 1.66, 3.07, depth])),
      rod(
        [center + side * 1.55, 3.07, wall],
        [center + side * 1.55, 3.07, depth],
        0.012,
        0.012,
        BRASS,
      ),
      curtain(center, side, depth, cloth),
      ...[-0.18, -0.06, 0.06, 0.18].map((ring) =>
        painted(
          new TorusGeometry(0.034, 0.008, 6, 16),
          BRASS,
          turned([center + side * 1.3 + ring, 3.07, depth], AXIS_Y, Math.PI / 2),
        ),
      ),
      ...tieback(center + side * 1.39, side, depth, wall),
    ]),
  ]
}

export function windowParts(windowX: number, wall: number, dark: boolean): BufferGeometry[] {
  const trim = dark ? '#b7ad99' : '#f1ead9'
  const cloth = dark ? '#8a4f4c' : '#c06a5e'
  return [-1, 1].flatMap((side) => oneWindow(side * windowX, wall, trim, cloth))
}
