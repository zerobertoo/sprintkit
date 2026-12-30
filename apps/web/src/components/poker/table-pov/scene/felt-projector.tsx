import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo } from 'react'
import { Vector3 } from 'three'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { clipNearPlane } from '../../../../lib/table-pov/clip-near-plane.ts'
import { projectToStage } from '../../../../lib/table-pov/project-to-stage.ts'
import { projectedBounds } from '../../../../lib/table-pov/projected-bounds.ts'
import { tableSizeFor } from '../../../../lib/table-pov/seating.ts'

const OUTLINE_POINTS = 96

export function FeltProjector({
  count,
  target,
  bottomInset,
}: {
  count: number
  target: RefObject<HTMLDivElement | null>
  // Kept for the hand, so a throw neither aims nor lands on it.
  bottomInset: number
}) {
  const invalidate = useThree((state) => state.invalidate)
  const outline = useMemo(() => {
    const { rx, rz } = tableSizeFor(count)
    return Array.from({ length: OUTLINE_POINTS }, (_, index) => {
      const angle = (index / OUTLINE_POINTS) * Math.PI * 2
      return [Math.cos(angle) * rx, Math.sin(angle) * rz] as const
    })
  }, [count])
  useEffect(() => invalidate(), [outline, bottomInset, invalidate])

  useFrame(({ camera, size }) => {
    const element = target.current
    if (!element) return
    camera.updateMatrixWorld()
    const seen = clipNearPlane(
      outline.map(([x, z]) =>
        new Vector3(x, TABLE_HEIGHT, z).applyMatrix4(camera.matrixWorldInverse),
      ),
      camera.near,
    )
    // Back to the world, which is what projectToStage takes.
    const points = seen.map((corner) =>
      projectToStage(corner.applyMatrix4(camera.matrixWorld), camera, size),
    )
    const bounds = projectedBounds(points, {
      width: size.width,
      height: size.height - bottomInset,
    })
    element.style.display = bounds ? '' : 'none'
    if (!bounds) return
    element.style.transform = `translate(${Math.round(bounds.x)}px, ${Math.round(bounds.y)}px)`
    element.style.width = `${Math.round(bounds.width)}px`
    element.style.height = `${Math.round(bounds.height)}px`
    // The box only holds the target: its shape is the felt as it is seen.
    const shape = points.map(({ x, y }) => [Math.round(x - bounds.x), Math.round(y - bounds.y)])
    element.style.setProperty(
      '--felt-shape',
      `polygon(${shape.map(([x, y]) => `${x}px ${y}px`).join()})`,
    )
    element.querySelector('polygon')?.setAttribute('points', shape.join(' '))
  })
  return null
}
