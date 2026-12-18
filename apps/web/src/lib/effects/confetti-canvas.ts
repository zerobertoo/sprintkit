const CONFETTI_TOKENS = ['--primary', '--olive', '--avatar-mint', '--avatar-peach']
const CONFETTI_Z_INDEX = 60

export type Confetti = ReturnType<typeof import('canvas-confetti')['create']>

export function readColorTokens(tokens: readonly string[] = CONFETTI_TOKENS): string[] {
  const styles = getComputedStyle(document.documentElement)
  return tokens.map((token) => styles.getPropertyValue(token).trim())
}

// The server's CSP is `script-src 'self'`, which blocks the blob worker the library's default
// instance starts, leaving an empty canvas. Our own instance draws on the main thread instead.
export function createConfettiCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: String(CONFETTI_Z_INDEX),
  })
  document.body.append(canvas)
  return canvas
}

export function createConfettiInstance(
  confetti: typeof import('canvas-confetti'),
  canvas: HTMLCanvasElement,
): Confetti {
  return confetti.create(canvas, { resize: true, useWorker: false, disableForReducedMotion: false })
}
