import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import { watchHudBlocks } from '../../../../lib/table-pov/hud-blocks.ts'
import type { OffscreenChannel } from '../../../../lib/table-pov/offscreen-channel.ts'
import { projectToStage } from '../../../../lib/table-pov/project-to-stage.ts'
import type { PovSeat } from '../../../../lib/table-pov/seating.ts'
import {
  layoutTags,
  offscreenSides,
  type PlacedTag,
  TAG_SIZE,
  type TagAnchor,
} from '../../../../lib/table-pov/tag-layout.ts'
import { characterName } from './character.tsx'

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
  offscreen,
}: {
  seats: TaggedSeat[]
  elements: Map<string, HTMLLIElement>
  offscreen: OffscreenChannel
}) {
  const invalidate = useThree((state) => state.invalidate)
  const scene = useThree((state) => state.scene)
  const canvas = useThree((state) => state.gl.domElement)
  const point = useRef(new Vector3())
  const previous = useRef<Map<string, PlacedTag>>(new Map())
  const hud = useRef<ReturnType<typeof watchHudBlocks> | null>(null)
  useEffect(() => invalidate(), [seats, invalidate])
  useEffect(() => {
    const stage = canvas.closest('[data-pov-stage]')
    if (!stage) return
    const watch = watchHudBlocks(stage, () => invalidate())
    hud.current = watch
    invalidate()
    return () => {
      watch.dispose()
      hud.current = null
    }
  }, [canvas, invalidate])

  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld()
    const anchors: TagAnchor[] = seats.map(({ id, seat }) => {
      // Where the person is now, which lags behind their seat while they move to it.
      const position = scene.getObjectByName(characterName(id))?.position
      point.current.set(position?.x ?? seat.body[0], TAG_HEIGHT, position?.z ?? seat.body[2])
      return { id, ...projectToStage(point.current, camera, size) }
    })
    previous.current = layoutTags(anchors, size, TAG_SIZE, previous.current, hud.current?.read())
    for (const [id, { x, y, edge }] of previous.current) {
      const element = elements.get(id)
      if (!element) continue
      element.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
      element.dataset.edge = edge ?? ''
      element.toggleAttribute('data-off-frame', edge !== null)
    }
    offscreen.publish(offscreenSides(previous.current))
  })
  return null
}
