import type { Vector3 } from 'three'

/** The part of a polygon, in the camera's own space, that lies at least `near` ahead of it (towards -z). */
export function clipNearPlane(outline: readonly Vector3[], near: number): Vector3[] {
  const limit = -near
  return outline.flatMap((from, index) => {
    const to = outline[(index + 1) % outline.length] as Vector3
    const kept = from.z <= limit ? [from] : []
    if (from.z <= limit === to.z <= limit) return kept
    return [...kept, from.clone().lerp(to, (limit - from.z) / (to.z - from.z))]
  })
}
