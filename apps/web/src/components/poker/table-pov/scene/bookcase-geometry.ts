import { type BufferGeometry, SphereGeometry, TorusGeometry } from 'three'
import { box, lathed, limb, painted, placed, rod, shade } from './geometry-parts.ts'

const BRASS = '#c49a3f'
const BOOK_COLORS = ['#8c3b3b', '#2f6f5e', '#c49a3f', '#4f6a93', '#e9e3d3', '#7a4b6b', '#b5623f']
const SHELVES = [0.79, 1.23, 1.67]
const BOOK_DEPTH = 0.18

// A fixed sequence, so the shelves look the same on every visit.
function sequence(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

/** Books standing from `left` to `right`, each with bands on its spine. */
function rowOfBooks(
  random: () => number,
  left: number,
  right: number,
  floor: number,
  z: number,
): BufferGeometry[] {
  const parts: BufferGeometry[] = []
  let x = left
  while (x < right - 0.04) {
    const width = Math.min(0.038 + random() * 0.045, right - x)
    const height = 0.22 + random() * 0.14
    const color = BOOK_COLORS[Math.floor(random() * BOOK_COLORS.length)] ?? '#8c3b3b'
    const center = x + width / 2
    parts.push(box([width - 0.006, height, BOOK_DEPTH], [center, floor + height / 2, z], color))
    const band = color === '#e9e3d3' ? '#8c3b3b' : '#e2c272'
    for (const share of random() > 0.35 ? [0.2, 0.78] : [0.66]) {
      parts.push(
        box(
          [width - 0.012, 0.014, 0.006],
          [center, floor + height * share, z + BOOK_DEPTH / 2],
          band,
          0.002,
        ),
      )
    }
    x += width
  }
  return parts
}

function lyingStack(x: number, floor: number, z: number): BufferGeometry[] {
  return [
    [0.25, '#4f6a93'],
    [0.22, '#e9e3d3'],
    [0.19, '#8c3b3b'],
  ].map(([width, color], index) =>
    box([Number(width), 0.042, BOOK_DEPTH], [x, floor + 0.022 + index * 0.044, z], String(color)),
  )
}

function globe(x: number, floor: number, z: number): BufferGeometry[] {
  const center = floor + 0.17
  return [
    lathed(
      [
        [0, 0],
        [0.065, 0],
        [0.05, 0.022],
        [0.014, 0.03],
        [0.012, 0.075],
        [0, 0.075],
      ],
      '#6b4a32',
      [x, floor, z],
    ),
    painted(new SphereGeometry(0.095, 24, 18), '#5f93b8', placed([x, center, z])),
    ...[
      [0.04, 0.035, 0.075],
      [-0.05, -0.01, 0.068],
      [0.01, -0.05, 0.072],
    ].map(([dx = 0, dy = 0, dz = 0]) =>
      painted(
        new SphereGeometry(0.036, 12, 8),
        '#7ea35c',
        placed([x + dx, center + dy, z + dz], [1.2, 0.8, 0.55]),
      ),
    ),
    painted(new TorusGeometry(0.108, 0.007, 8, 32, Math.PI * 1.3), BRASS).translate(x, center, z),
  ]
}

function smallPlant(x: number, floor: number, z: number): BufferGeometry[] {
  return [
    lathed(
      [
        [0, 0],
        [0.045, 0],
        [0.062, 0.09],
        [0.052, 0.09],
        [0, 0.075],
      ],
      '#b96e4e',
      [x, floor, z],
    ),
    ...Array.from({ length: 9 }, (_unused, leaf) => {
      const angle = leaf * 2.4
      const out = 0.02 + (leaf % 3) * 0.022
      return painted(
        new SphereGeometry(0.038, 10, 8),
        leaf % 2 ? '#55925c' : '#3f7a4c',
        placed(
          [x + Math.cos(angle) * out, floor + 0.11 + (leaf % 4) * 0.02, z + Math.sin(angle) * out],
          [1, 0.7, 1],
        ),
      )
    }),
  ]
}

function trophy(x: number, floor: number, z: number): BufferGeometry[] {
  return [
    box([0.12, 0.05, 0.12], [x, floor + 0.025, z], '#3c2a1d', 0.008),
    lathed(
      [
        [0, 0],
        [0.042, 0],
        [0.014, 0.022],
        [0.012, 0.08],
        [0.04, 0.1],
        [0.066, 0.15],
        [0.072, 0.22],
        [0.062, 0.22],
        [0, 0.15],
      ],
      BRASS,
      [x, floor + 0.05, z],
    ),
    ...[-1, 1].map((side) =>
      painted(
        new TorusGeometry(0.034, 0.008, 8, 20, Math.PI).rotateZ((-side * Math.PI) / 2),
        BRASS,
        placed([x + side * 0.066, floor + 0.222, z]),
      ),
    ),
  ]
}

/** A cupboard with its open shelves on top, as one piece low enough for the clock above. */
export function bookcaseParts(wall: number, dark: boolean): BufferGeometry[] {
  const wood = dark ? '#6b4a32' : '#80583a'
  const top = dark ? '#8d6442' : '#a5754b'
  const z = wall + 0.16
  const random = sequence(23)
  const [low = 0, middle = 0, high = 0] = SHELVES.map((shelf) => shelf + 0.02)

  return [
    box([1.56, 0.6, 0.42], [0, 0.4, wall + 0.25], wood, 0.02),
    box([1.68, 0.05, 0.49], [0, 0.735, wall + 0.265], top, 0.018),
    box([1.62, 0.08, 0.46], [0, 0.06, wall + 0.25], shade(wood, 0.8), 0.015),
    ...[-0.37, 0.37].flatMap((x) => [
      box([0.68, 0.46, 0.02], [x, 0.4, wall + 0.465], top, 0.008),
      box([0.52, 0.31, 0.02], [x, 0.4, wall + 0.474], wood, 0.01),
      limb(
        [x - Math.sign(x) * 0.29, 0.37, wall + 0.5],
        [x - Math.sign(x) * 0.29, 0.44, wall + 0.5],
        0.011,
        BRASS,
      ),
    ]),
    ...[-0.75, 0.75].map((x) => box([0.07, 1.4, 0.32], [x, 1.45, z], wood, 0.015)),
    ...SHELVES.map((shelf) => box([1.46, 0.035, 0.29], [0, shelf, z], wood, 0.008)),
    box([1.66, 0.07, 0.36], [0, 2.17, wall + 0.18], wood, 0.02),
    box([1.76, 0.035, 0.4], [0, 2.218, wall + 0.2], top, 0.014),
    // the back stands proud of the chair rail, which would otherwise cross the shelves
    box([1.5, 1.4, 0.02], [0, 1.45, wall + 0.035], '#5a3d29'),

    ...rowOfBooks(random, -0.71, 0.06, low, z),
    ...lyingStack(0.22, low, z),
    ...rowOfBooks(random, 0.39, 0.71, low, z),

    ...globe(-0.57, middle, z),
    ...rowOfBooks(random, -0.4, 0.34, middle, z),
    box([0.05, 0.3, BOOK_DEPTH], [0.41, middle + 0.147, z], '#2f6f5e', 0.008, [0, 0, 0.28]),
    ...smallPlant(0.6, middle, z),

    ...rowOfBooks(random, -0.71, -0.22, high, z),
    ...trophy(-0.08, high, z),
    ...rowOfBooks(random, 0.07, 0.45, high, z),
    ...lyingStack(0.58, high, z),
    rod([-0.83, 2.2, wall + 0.2], [0.83, 2.2, wall + 0.2], 0.004, 0.004, BRASS),
  ]
}
