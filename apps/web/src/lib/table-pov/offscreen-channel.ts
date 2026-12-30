import type { OffscreenSides } from './tag-layout.ts'

/** Notifies React only on change, not on every frame. */
export function createOffscreenChannel() {
  let sides: OffscreenSides = { left: [], right: [] }
  const listeners = new Set<() => void>()
  return {
    read: () => sides,
    publish(next: OffscreenSides) {
      if (`${next.left}|${next.right}` === `${sides.left}|${sides.right}`) return
      sides = next
      for (const listener of listeners) listener()
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export type OffscreenChannel = ReturnType<typeof createOffscreenChannel>
