export const CONFETTI_PARTICLE_SHARE_IN_SOFTWARE = 0.4

const SOFTWARE_RENDERER_PATTERN = /swiftshader|llvmpipe|softpipe|software|basic render/i

export function isSoftwareRenderer(renderer: string | null): boolean {
  return renderer !== null && SOFTWARE_RENDERER_PATTERN.test(renderer)
}

export function confettiParticleCount(particleCount: number, software: boolean): number {
  return software ? Math.round(particleCount * CONFETTI_PARTICLE_SHARE_IN_SOFTWARE) : particleCount
}

let cachedSoftwareRendering: boolean | null = null

/**
 * With browser hardware acceleration off, canvas, blur and large shadows are rasterized on the CPU. The renderer
 * string is the only signal available before the first slow frame, and it is read once per page load.
 */
export function isSoftwareRendering(): boolean {
  if (cachedSoftwareRendering !== null) return cachedSoftwareRendering
  cachedSoftwareRendering = isSoftwareRenderer(readRendererName())
  return cachedSoftwareRendering
}

// No WebGL at all (the usual case with acceleration off) also means CPU-only compositing.
function readRendererName(): string | null {
  try {
    const context = document.createElement('canvas').getContext('webgl')
    if (!context) return 'software: no webgl'
    const info = context.getExtension('WEBGL_debug_renderer_info')
    const name = info ? context.getParameter(info.UNMASKED_RENDERER_WEBGL) : null
    context.getExtension('WEBGL_lose_context')?.loseContext()
    return typeof name === 'string' ? name : null
  } catch {
    return null
  }
}
