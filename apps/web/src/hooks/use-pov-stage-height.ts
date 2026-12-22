import { useLayoutEffect, useRef, useState } from 'react'
import { settledStageHeight } from '../lib/table-pov/availability.ts'
import { useViewportHeight } from './use-narrow-screen.ts'

const TOOLBAR_ROW_GAP = 8

export function usePovStageHeight() {
  const viewportHeight = useViewportHeight()
  const [header, setHeader] = useState<HTMLElement | null>(null)
  const [headerHeight, setHeaderHeight] = useState(0)
  useLayoutEffect(() => {
    if (!header) return
    // The room toolbar leaves with the flat table, so its own row must not count against the 3D stage.
    const update = () => {
      const toolbar = header.querySelector<HTMLElement>('[data-room-toolbar]')
      const ownRow = toolbar && !matchMedia('(min-width: 1280px)').matches
      setHeaderHeight(header.offsetHeight - (ownRow ? toolbar.offsetHeight + TOOLBAR_ROW_GAP : 0))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(header)
    return () => observer.disconnect()
  }, [header])
  const measured = Math.max(0, viewportHeight - headerHeight)
  const settled = useRef(measured)
  settled.current = settledStageHeight(settled.current, measured)
  return { headerRef: setHeader, stageHeight: settled.current }
}
