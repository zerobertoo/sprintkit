import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CONFETTI_PARTICLE_SHARE_IN_SOFTWARE,
  confettiParticleCount,
  hasWebglSupport,
  isSoftwareReading,
  isSoftwareRenderer,
  isWebglReading,
  RENDERER_READING,
} from './render-capability.ts'

describe('isSoftwareRenderer', () => {
  it.each([
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'Microsoft Basic Render Driver',
    'Mesa Software Rasterizer',
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)',
  ])('flags %s', (renderer) => {
    expect(isSoftwareRenderer(renderer)).toBe(true)
  })

  it.each([
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'Apple M2',
    'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
  ])('does not flag %s', (renderer) => {
    expect(isSoftwareRenderer(renderer)).toBe(false)
  })

  it('treats a missing renderer as unknown, not as software', () => {
    expect(isSoftwareRenderer(null)).toBe(false)
  })
})

describe('confettiParticleCount', () => {
  it('keeps the full burst on hardware rendering', () => {
    expect(confettiParticleCount(70, false)).toBe(70)
  })

  it('thins the burst on software rendering', () => {
    expect(confettiParticleCount(70, true)).toBe(
      Math.round(70 * CONFETTI_PARTICLE_SHARE_IN_SOFTWARE),
    )
    expect(confettiParticleCount(70, true)).toBeLessThan(70)
  })
})

describe('isWebglReading', () => {
  it('is false only when no context could be created', () => {
    expect(isWebglReading({ kind: RENDERER_READING.noWebgl })).toBe(false)
    expect(isWebglReading({ kind: RENDERER_READING.renderer, name: null })).toBe(true)
    expect(isWebglReading({ kind: RENDERER_READING.renderer, name: 'Apple M2' })).toBe(true)
  })
})

describe('isSoftwareReading', () => {
  it('does not take a missing WebGL context for software rendering', () => {
    expect(isSoftwareReading({ kind: RENDERER_READING.noWebgl })).toBe(false)
  })

  it('judges a read renderer by its name', () => {
    expect(
      isSoftwareReading({
        kind: RENDERER_READING.renderer,
        name: 'llvmpipe (LLVM 15.0.7, 256 bits)',
      }),
    ).toBe(true)
    expect(isSoftwareReading({ kind: RENDERER_READING.renderer, name: 'Apple M2' })).toBe(false)
    expect(isSoftwareReading({ kind: RENDERER_READING.renderer, name: null })).toBe(false)
  })
})

describe('hasWebglSupport', () => {
  afterEach(() => vi.unstubAllGlobals())

  function stubContexts(supported: string[]) {
    const getContext = (contextId: string) =>
      supported.includes(contextId) ? { getExtension: () => null } : null
    vi.stubGlobal('document', { createElement: () => ({ getContext }) })
  }

  // three only creates WebGL 2 contexts, so a WebGL 1 browser cannot draw the 3D table.
  it('asks for WebGL 2, not WebGL 1', () => {
    stubContexts(['webgl'])
    expect(hasWebglSupport()).toBe(false)
    stubContexts(['webgl2'])
    expect(hasWebglSupport()).toBe(true)
  })
})
