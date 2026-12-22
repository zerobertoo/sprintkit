import { useLayoutEffect, useRef, useState } from 'react'
import { settledStageHeight } from '../lib/table-pov/availability.ts'
import { useViewportHeight } from './use-narrow-screen.ts'

/** The window height left under the header, which the first-person stage fills. */
export function usePovStageHeight() {
  const viewportHeight = useViewportHeight()
  const [header, setHeader] = useState<HTMLElement | null>(null)
  const [headerHeight, setHeaderHeight] = useState(0)
  useLayoutEffect(() => {
    if (!header) return
    const update = () => setHeaderHeight(header.offsetHeight)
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
