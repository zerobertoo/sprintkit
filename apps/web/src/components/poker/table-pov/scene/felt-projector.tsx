import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import { Vector3 } from 'three'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { projectedBounds } from '../../../../lib/table-pov/projected-bounds.ts'
import { tableSizeFor } from '../../../../lib/table-pov/seating.ts'

const OUTLINE_POINTS = 32

/** Keeps the HTML target for throws over the felt. */
export function FeltProjector({
  count,
  target,
}: {
  count: number
  target: RefObject<HTMLDivElement | null>
}) {
  const invalidate = useThree((state) => state.invalidate)
  const point = useRef(new Vector3())
  const outline = useMemo(() => {
    const { rx, rz } = tableSizeFor(count)
    return Array.from({ length: OUTLINE_POINTS }, (_, index) => {
      const angle = (index / OUTLINE_POINTS) * Math.PI * 2
      return [Math.cos(angle) * rx, Math.sin(angle) * rz] as const
    })
  }, [count])
  useEffect(() => invalidate(), [outline, invalidate])

  useFrame(({ camera, size }) => {
    const element = target.current
    if (!element) return
    camera.updateMatrixWorld()
    const points = outline.map(([x, z]) => {
      const view = point.current.set(x, TABLE_HEIGHT, z).applyMatrix4(camera.matrixWorldInverse)
      const behind = view.z > 0
      const screen = view.applyMatrix4(camera.projectionMatrix)
      return {
        behind,
        x: ((screen.x + 1) / 2) * size.width,
        y: ((1 - screen.y) / 2) * size.height,
      }
    })
    const bounds = projectedBounds(points, size)
    element.style.display = bounds ? '' : 'none'
    if (!bounds) return
    element.style.transform = `translate(${Math.round(bounds.x)}px, ${Math.round(bounds.y)}px)`
    element.style.width = `${Math.round(bounds.width)}px`
    element.style.height = `${Math.round(bounds.height)}px`
  })
  return null
}
