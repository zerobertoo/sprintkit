/**
 * Where the clock is partway through swapping faces: it turns edge on, then comes back
 * from the other side.
 *
 * @param progress how far the flip has gone, from 0 to 1
 * @param halfWidth half of the widest face, so the turning side never sinks into the wall
 */
export function clockFlipPose(progress: number, halfWidth: number) {
  const clamped = Math.min(Math.max(progress, 0), 1)
  const eased = clamped * clamped * (3 - 2 * clamped)
  const swapped = eased >= 0.5
  const angle = (swapped ? eased - 1 : eased) * Math.PI
  return { angle, lift: Math.abs(Math.sin(angle)) * halfWidth, swapped }
}
