import { type BufferGeometry, ExtrudeGeometry, Shape } from 'three'
import { box, painted } from './geometry-parts.ts'

const SHELL = '#eef0ee'
const SHADOW = '#3a3d44'
// the room is drawn roomier than life, and a unit at true size looked like a toy beside the pictures
const SIZE = 1.6
const WIDTH = 1.18
const BEVEL = 0.014
// how far the slanted underside, where the air comes out, leans back
const MOUTH_TILT = 0.66

/** The unit seen from the side, extruded across its width: flat on top, round in front. */
function shellPart(): BufferGeometry {
  // across is how far from the wall, up is height
  const side = new Shape()
  side.moveTo(0, 0.162)
  side.lineTo(0.17, 0.162)
  side.quadraticCurveTo(0.222, 0.155, 0.228, 0.08)
  side.quadraticCurveTo(0.232, -0.02, 0.205, -0.072)
  side.lineTo(0.135, -0.158)
  side.lineTo(0, -0.158)
  side.closePath()
  const shell = new ExtrudeGeometry(side, {
    depth: WIDTH,
    curveSegments: 14,
    bevelSize: BEVEL,
    bevelThickness: BEVEL,
    bevelSegments: 3,
  })
  return painted(shell.translate(0, 0, -WIDTH / 2).rotateY(-Math.PI / 2), SHELL)
}

/** A wall split unit facing +z, centred on its back. The piping runs inside the wall. */
export function airConditionerParts(): BufferGeometry[] {
  return [
    shellPart(),
    box([1.04, 0.078, 0.012], [0, -0.122, 0.18], SHADOW, 0.004, [MOUTH_TILT, 0, 0]),
    box([1.02, 0.034, 0.008], [0, -0.152, 0.175], SHELL, 0.003, [MOUTH_TILT + 0.8, 0, 0]),
    ...[-0.34, 0, 0.34].map((x) =>
      box([0.008, 0.06, 0.012], [x, -0.12, 0.186], '#c9ccc9', 0.003, [MOUTH_TILT, 0, 0]),
    ),
    box([WIDTH, 0.005, 0.006], [0, -0.035, 0.238], '#b9bdb9', 0.002),
    box([0.11, 0.042, 0.006], [0.4, 0.03, 0.243], '#1f2a2e', 0.002),
    ...[0.38, 0.405, 0.43].map((x) =>
      box([0.014, 0.022, 0.003], [x, 0.03, 0.247], '#7fe0c0', 0.001),
    ),
    box([0.016, 0.01, 0.004], [0.5, 0.03, 0.244], '#4fbf78', 0.002),
  ].map((part) => part.scale(SIZE, SIZE, SIZE))
}
