export const CONFETTI_PARTICLE_SHARE_IN_SOFTWARE = 0.4

const SOFTWARE_RENDERER_PATTERN = /swiftshader|llvmpipe|softpipe|software|basic render/i

export const RENDERER_READING = { noWebgl: 'no-webgl', renderer: 'renderer' } as const

export type RendererReading =
  | { kind: typeof RENDERER_READING.noWebgl }
  | { kind: typeof RENDERER_READING.renderer; name: string | null }

export function isSoftwareRenderer(renderer: string | null): boolean {
  return renderer !== null && SOFTWARE_RENDERER_PATTERN.test(renderer)
}

// A missing context says nothing about the GPU (privacy settings, blocklists and context limits all cause it),
// so only a renderer name can flag software rendering; felt dust still has its own frame budget as a safety net.
export function isSoftwareReading(reading: RendererReading): boolean {
  return reading.kind === RENDERER_READING.renderer && isSoftwareRenderer(reading.name)
}

export function isWebglReading(reading: RendererReading): boolean {
  return reading.kind === RENDERER_READING.renderer
}

export function confettiParticleCount(particleCount: number, software: boolean): number {
  return software ? Math.round(particleCount * CONFETTI_PARTICLE_SHARE_IN_SOFTWARE) : particleCount
}

let cachedSoftwareRendering: boolean | null = null

// With hardware acceleration off, canvas, blur and large shadows run on the CPU; the renderer string is the only
// signal available before the first slow frame. A missing WebGL context is not cached: it can be a passing
// failure (context limit reached), so the next call reads again.
export function isSoftwareRendering(): boolean {
  if (cachedSoftwareRendering !== null) return cachedSoftwareRendering
  const reading = readRenderer('webgl')
  const software = isSoftwareReading(reading)
  if (reading.kind === RENDERER_READING.renderer) cachedSoftwareRendering = software
  return software
}

let cachedWebglSupport = false

// Only a positive answer is cached, for the same reason as above: a missing context can be passing.
export function hasWebglSupport(): boolean {
  if (cachedWebglSupport) return true
  // WebGL 2 because three creates nothing else.
  cachedWebglSupport = isWebglReading(readRenderer('webgl2'))
  return cachedWebglSupport
}

function readRenderer(contextId: 'webgl' | 'webgl2'): RendererReading {
  try {
    const context = document
      .createElement('canvas')
      .getContext(contextId) as WebGLRenderingContext | null
    if (!context) return { kind: RENDERER_READING.noWebgl }
    const info = context.getExtension('WEBGL_debug_renderer_info')
    const name = info ? context.getParameter(info.UNMASKED_RENDERER_WEBGL) : null
    context.getExtension('WEBGL_lose_context')?.loseContext()
    return { kind: RENDERER_READING.renderer, name: typeof name === 'string' ? name : null }
  } catch {
    return { kind: RENDERER_READING.renderer, name: null }
  }
}
