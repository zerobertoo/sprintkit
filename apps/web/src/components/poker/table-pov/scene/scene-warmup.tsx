import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'

// a lost context never finishes compiling, and the room must not stay covered for it
const COMPILE_LIMIT_MS = 5000

/**
 * Compiles the shaders while nothing is being drawn, so the first frame does not freeze the page.
 *
 * @param compiled - whether that is done and frames may be drawn
 * @param onCompiled - the shaders are ready
 * @param onShown - the first frame is on screen
 */
export function SceneWarmup({
  compiled,
  onCompiled,
  onShown,
}: {
  compiled: boolean
  onCompiled: () => void
  onShown: () => void
}) {
  const get = useThree((state) => state.get)

  useEffect(() => {
    let cancelled = false
    const { gl, scene, camera } = get()
    const done = () => {
      clearTimeout(limit)
      if (!cancelled) onCompiled()
    }
    const limit = setTimeout(done, COMPILE_LIMIT_MS)
    gl.compileAsync(scene, camera).then(done, done)
    return () => {
      cancelled = true
      clearTimeout(limit)
    }
  }, [get, onCompiled])

  useEffect(() => {
    if (!compiled) return
    get().invalidate()
    // two frames: the first draws the room, the second starts after it has been painted
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(onShown)
    })
    return () => cancelAnimationFrame(frame)
  }, [compiled, get, onShown])

  return null
}
