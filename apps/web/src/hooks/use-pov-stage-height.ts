import { useLayoutEffect, useState } from 'react'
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
  return { headerRef: setHeader, stageHeight: Math.max(0, viewportHeight - headerHeight) }
}
