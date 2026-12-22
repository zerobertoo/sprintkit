import type { Look } from '../../../lib/table-pov/camera.ts'

/** Where the head points, kept outside React so a drag costs no render. */
export interface PovControls {
  look: Look
  setLook: (look: Look) => void
  subscribe: (listener: () => void) => () => void
}

export function createPovControls(onHead: (head: Look) => void): PovControls {
  const listeners = new Set<() => void>()
  const controls: PovControls = {
    look: { yaw: 0, pitch: 0 },
    setLook(look) {
      controls.look = look
      onHead(look)
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  return controls
}
