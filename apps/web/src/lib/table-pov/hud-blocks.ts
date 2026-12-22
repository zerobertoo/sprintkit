import { createLazyMeasure } from './lazy-measure.ts'
import type { BlockedArea } from './tag-layout.ts'

// Controls the tags must not sit on; the second is for what may overlap other controls but not a tag.
const SELECTOR = '[data-hud-block], [data-tag-avoid]'

/** The areas of the stage taken by controls, measured again only after one of them changed. */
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
