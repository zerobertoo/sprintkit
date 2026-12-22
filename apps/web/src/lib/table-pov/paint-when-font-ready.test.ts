import { describe, expect, it, vi } from 'vitest'
import { paintWhenFontReady } from './paint-when-font-ready.ts'

const fonts = (ready: boolean) => ({
  check: () => ready,
  load: () => Promise.resolve([]),
})

describe('paintWhenFontReady', () => {
  it('paints once when the font is already there', async () => {
    const paint = vi.fn()
    const repainted = vi.fn()
    paintWhenFontReady(fonts(true), '74px Sans', paint, repainted)
    await Promise.resolve()
    expect(paint).toHaveBeenCalledTimes(1)
    expect(repainted).not.toHaveBeenCalled()
  })

  it('paints again, and says so, once the font arrives', async () => {
    const paint = vi.fn()
    const repainted = vi.fn()
    paintWhenFontReady(fonts(false), '74px Sans', paint, repainted)
    expect(paint).toHaveBeenCalledTimes(1)
    await new Promise((resolve) => setTimeout(resolve))
    expect(paint).toHaveBeenCalledTimes(2)
    expect(repainted).toHaveBeenCalledTimes(1)
  })
})
