import type { WallPictureSlot } from '@sprintkit/shared'

export interface WallFrame {
  slot: WallPictureSlot
  x: number
  z: number
  /** Turns the picture away from the wall it hangs on. */
  yaw: number
  width: number
  height: number
}

export function wallFramesFor({
  rz,
  wall,
  halfWidth,
}: {
  rz: number
  wall: number
  halfWidth: number
}): WallFrame[] {
  const right = { x: halfWidth, yaw: -Math.PI / 2 }
  return [
    { slot: 'landscape', ...right, z: -1.55, width: 1.3, height: 0.86 },
    { slot: 'portrait', ...right, z: -0.25, width: 0.7, height: 0.9 },
    { slot: 'square', x: -halfWidth, z: rz + 0.5, yaw: Math.PI / 2, width: 0.9, height: 0.9 },
    // off centre: the head cannot turn far enough to show the middle of the back wall
    { slot: 'panorama', x: -halfWidth * 0.5, z: -wall, yaw: Math.PI, width: 2.2, height: 0.8 },
  ]
}
