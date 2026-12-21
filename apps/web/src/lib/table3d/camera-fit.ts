interface CameraFitInput {
  aspect: number
  fovDegrees: number
  halfWidth: number
  halfDepth: number
}

/** Distance at which a camera with the given vertical field of view sees the whole table footprint. */
export function fitCameraDistance({
  aspect,
  fovDegrees,
  halfWidth,
  halfDepth,
}: CameraFitInput): number {
  const verticalHalfTangent = Math.tan((fovDegrees * Math.PI) / 360)
  const horizontalHalfTangent = verticalHalfTangent * aspect
  return Math.max(halfDepth / verticalHalfTangent, halfWidth / horizontalHalfTangent)
}
