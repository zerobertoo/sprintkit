import { headLook, type Look, parallaxLook } from '../../../lib/table-pov/camera.ts'

type Lean = ReturnType<typeof parallaxLook>

/** Where the head points, kept outside React so a pointer move costs no render. */
export interface PovControls {
  look: Look
  parallax: Lean
  setLook: (look: Look) => void
  setParallax: (parallax: Lean) => void
  subscribe: (listener: () => void) => () => void
}

export function createPovControls(onHead: (head: Look) => void): PovControls {
  const listeners = new Set<() => void>()
  const notify = () => {
    onHead(headLook(controls.look, controls.parallax))
    for (const listener of listeners) listener()
  }
  const controls: PovControls = {
    look: { yaw: 0, pitch: 0 },
    parallax: parallaxLook(0, 0),
    setLook(look) {
      controls.look = look
      notify()
    },
    setParallax(parallax) {
      controls.parallax = parallax
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  return controls
}
