import { createLazyMeasure } from './lazy-measure.ts'
import type { BlockedArea } from './tag-layout.ts'

// Tags avoid both; `data-tag-avoid` marks what other controls may still overlap.
const SELECTOR = '[data-hud-block], [data-tag-avoid]'

export function watchHudBlocks(stage: Element, onChange: () => void) {
  const resizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(changed)
  const observed = new WeakSet<Element>()
  // Once per element: every call to observe reports the element again.
  const observeResizes = (element: Element) => {
    if (observed.has(element)) return
    observed.add(element)
    resizes?.observe(element)
  }
  const lazy = createLazyMeasure((): BlockedArea[] => {
    const origin = stage.getBoundingClientRect()
    observeResizes(stage)
    return [...stage.querySelectorAll(SELECTOR)].map((block) => {
      observeResizes(block)
      const { left, top, width, height } = block.getBoundingClientRect()
      return { x: left - origin.left, y: top - origin.top, width, height }
    })
  })
  function changed() {
    lazy.invalidate()
    onChange()
  }
  // Not "style": the projectors write it on every frame.
  const mutations = new MutationObserver(changed)
  mutations.observe(stage, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['class', 'aria-expanded'],
  })
  return {
    read: () => lazy.read(),
    dispose() {
      mutations.disconnect()
      resizes?.disconnect()
    },
  }
}
