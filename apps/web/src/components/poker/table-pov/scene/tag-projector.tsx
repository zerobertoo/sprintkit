import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import type { PovSeat } from '../../../../lib/table-pov/seating.ts'
import { layoutTags, type PlacedTag, type TagAnchor } from '../../../../lib/table-pov/tag-layout.ts'
import { TAG_SIZE } from '../hud/seat-tags.tsx'

// Just above the top of a head.
const TAG_HEIGHT = 1.6

export interface TaggedSeat {
  id: string
  seat: PovSeat
}

/** Keeps each HTML tag over its character, writing straight to the DOM so no frame costs a render. */
export function TagProjector({
  seats,
  elements,
}: {
  seats: TaggedSeat[]
  elements: Map<string, HTMLLIElement>
}) {
  const invalidate = useThree((state) => state.invalidate)
  const point = useRef(new Vector3())
  const previous = useRef<Map<string, PlacedTag>>(new Map())
  useEffect(() => invalidate(), [seats, invalidate])

  useFrame(({ camera, size, gl }) => {
    camera.updateMatrixWorld()
    const anchors: TagAnchor[] = seats.map(({ id, seat }) => {
      const view = point.current
        .set(seat.body[0], TAG_HEIGHT, seat.body[2])
        .applyMatrix4(camera.matrixWorldInverse)
      const behind = view.z > 0
      const screen = view.applyMatrix4(camera.projectionMatrix)
      return {
        id,
        behind,
        x: ((screen.x + 1) / 2) * size.width,
        y: ((1 - screen.y) / 2) * size.height,
      }
    })
    const stage = gl.domElement.closest('[data-pov-stage]')
    const origin = stage?.getBoundingClientRect()
    const blocked = [...(stage?.querySelectorAll('[data-hud-block]') ?? [])].map((block) => {
      const { left, top, width, height } = block.getBoundingClientRect()
      return { x: left - (origin?.left ?? 0), y: top - (origin?.top ?? 0), width, height }
    })
    previous.current = layoutTags(anchors, size, TAG_SIZE, previous.current, blocked)
    for (const [id, { x, y, edge }] of previous.current) {
      const element = elements.get(id)
      if (!element) continue
      element.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
      element.dataset.edge = edge ?? ''
    }
  })
  return null
}
