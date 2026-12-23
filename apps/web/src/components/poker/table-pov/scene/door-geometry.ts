import { type BufferGeometry, CylinderGeometry, SphereGeometry, Vector3 } from 'three'
import { box, limb, painted, placed, shade, turned } from './geometry-parts.ts'

const BRASS = '#c49a3f'
const AXIS_X = new Vector3(1, 0, 0)

/** A raised panel inside its moulding. */
function panelParts(x: number, y: number, width: number, height: number, wood: string) {
  const moulding = shade(wood, 1.25)
  const bar = 0.028
  return [
    box([width, height, 0.012], [x, y, 0.066], shade(wood, 0.72), 0.004),
    ...[-1, 1].map((end) => box([width, bar, 0.022], [x, y + (end * height) / 2, 0.074], moulding)),
    ...[-1, 1].map((side) =>
      box([bar, height, 0.022], [x + (side * width) / 2, y, 0.074], moulding),
    ),
    box([width - 0.11, height - 0.11, 0.02], [x, y, 0.074], wood, 0.01),
  ]
}

/** A panelled door facing +z, with its casing, hardware, mat and light switch. */
export function doorParts(wood: string, trim: string): BufferGeometry[] {
  const leaf = shade(wood, 1.12)
  return [
    ...[-1, 1].map((side) => box([0.11, 2.27, 0.09], [side * 0.555, 1.135, 0.045], trim, 0.02)),
    box([1.29, 0.12, 0.1], [0, 2.31, 0.05], trim, 0.02),
    box([1.34, 0.035, 0.12], [0, 2.385, 0.06], trim, 0.012),
    box([1, 2.23, 0.06], [0, 1.12, 0.035], leaf),
    ...[-0.22, 0.22].flatMap((x) => [
      ...panelParts(x, 1.62, 0.34, 0.86, leaf),
      ...panelParts(x, 0.56, 0.34, 0.66, leaf),
    ]),
    painted(
      new CylinderGeometry(0.052, 0.052, 0.018, 24),
      BRASS,
      turned([-0.4, 1.06, 0.075], AXIS_X, Math.PI / 2),
    ),
    limb([-0.4, 1.06, 0.08], [-0.4, 1.06, 0.13], 0.016, BRASS),
    limb([-0.4, 1.06, 0.13], [-0.29, 1.055, 0.135], 0.017, BRASS),
    painted(new SphereGeometry(0.022, 12, 8), BRASS, placed([-0.4, 0.95, 0.072], [1, 1, 0.4])),
    ...[0.35, 1.15, 1.95].map((y) => box([0.022, 0.13, 0.03], [0.49, y, 0.07], BRASS, 0.008)),
    box([0.92, 0.022, 0.5], [0, 0.015, 0.42], '#8a6a45', 0.01),
    box([0.78, 0.01, 0.37], [0, 0.028, 0.42], '#a8865a', 0.004),
    box([0.12, 0.17, 0.02], [-0.78, 1.15, 0.012], '#f1ead9', 0.008),
    box([0.035, 0.065, 0.02], [-0.78, 1.16, 0.028], '#d8d0bc', 0.006),
  ]
}
