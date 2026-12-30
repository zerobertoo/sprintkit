export interface ProjectedPoint {
  x: number
  y: number
  behind: boolean
}

export interface ScreenBounds {
  x: number
  y: number
  width: number
  height: number
}

export function projectedBounds(
  points: readonly ProjectedPoint[],
  size: { width: number; height: number },
): ScreenBounds | null {
  // A point behind the camera projects mirrored, to nowhere near the shape.
  const ahead = points.filter((point) => !point.behind)
  if (ahead.length === 0) return null
  const xs = ahead.map((point) => point.x)
  const ys = ahead.map((point) => point.y)
  const x = Math.max(0, Math.min(...xs))
  const y = Math.max(0, Math.min(...ys))
  const width = Math.min(size.width, Math.max(...xs)) - x
  const height = Math.min(size.height, Math.max(...ys)) - y
  return width > 0 && height > 0 ? { x, y, width, height } : null
}
