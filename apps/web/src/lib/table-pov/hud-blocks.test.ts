// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { watchHudBlocks } from './hud-blocks.ts'

const settle = () => new Promise((resolve) => setTimeout(resolve))

function stageWithBlock() {
  const stage = document.createElement('section')
  const block = document.createElement('div')
  block.setAttribute('data-hud-block', '')
  stage.append(block)
  const measure = vi.fn(() => new DOMRect(10, 20, 100, 50))
  block.getBoundingClientRect = measure
  return { stage, block, measure }
}

describe('watchHudBlocks', () => {
  it('measures again only after the controls changed', async () => {
    const { stage, block, measure } = stageWithBlock()
    const changed = vi.fn()
    const watch = watchHudBlocks(stage, changed)
    expect(watch.read()).toEqual([{ x: 10, y: 20, width: 100, height: 50 }])
    watch.read()
    expect(measure).toHaveBeenCalledTimes(1)

    block.className = 'open'
    await settle()
    expect(changed).toHaveBeenCalled()
    watch.read()
    expect(measure).toHaveBeenCalledTimes(2)
    watch.dispose()
  })

  // A ResizeObserver reports every element it is asked to observe, so asking again would never end.
  it('asks to observe each control only once', async () => {
    const observed: Element[] = []
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(element: Element) {
          observed.push(element)
        }
        disconnect() {}
      },
    )
    const { stage, block } = stageWithBlock()
    const watch = watchHudBlocks(stage, () => {})
    watch.read()
    block.className = 'open'
    await settle()
    watch.read()
    expect(observed).toEqual([stage, block])
    watch.dispose()
    vi.unstubAllGlobals()
  })

  it('counts what only has to be kept clear of tags', () => {
    const { stage } = stageWithBlock()
    const bar = document.createElement('div')
    bar.setAttribute('data-tag-avoid', '')
    stage.append(bar)
    const watch = watchHudBlocks(stage, () => {})
    expect(watch.read()).toHaveLength(2)
    watch.dispose()
  })

  it('ignores the styles the projectors write on every frame', async () => {
    const { stage, block } = stageWithBlock()
    const changed = vi.fn()
    const watch = watchHudBlocks(stage, changed)
    block.style.transform = 'translate(1px, 1px)'
    stage.dataset.drawCalls = '12'
    await settle()
    expect(changed).not.toHaveBeenCalled()
    watch.dispose()
  })
})
