import { describe, expect, it } from 'vitest'
import { AVATAR_ACCESSORY, avatarDataUriOf, avatarFaceUriOf, avatarLookOf } from './avatar.ts'

const SEEDS = Array.from({ length: 40 }, (_unused, index) => `seed-${index}`)

describe('avatarDataUriOf', () => {
  it('gives the same face for the same seed', () => {
    expect(avatarDataUriOf('seed-one')).toBe(avatarDataUriOf('seed-one'))
  })

  it('gives different faces for different seeds', () => {
    expect(avatarDataUriOf('seed-one')).not.toBe(avatarDataUriOf('seed-two'))
  })

  it('is an inline image, so no request leaves the browser', () => {
    expect(avatarDataUriOf('seed-one').startsWith('data:image/svg+xml')).toBe(true)
  })
})

describe('avatarLookOf', () => {
  it('dresses the character in the colours of its avatar', () => {
    for (const seed of SEEDS) {
      const svg = decodeURIComponent(avatarDataUriOf(seed))
      const { bodyColor, inkColor } = avatarLookOf(seed)
      expect(bodyColor).toMatch(/^#[0-9a-f]{6}$/i)
      expect(svg).toContain(bodyColor)
      expect(svg).toContain(inkColor)
    }
  })

  it('always gives a seed the same accessory', () => {
    expect(avatarLookOf('seed-one').accessory).toBe(avatarLookOf('seed-one').accessory)
  })

  it('has no cap to give out', () => {
    const worn = new Set<string>(SEEDS.map((seed) => avatarLookOf(seed).accessory))
    expect(worn).not.toContain('cap')
  })

  it('leaves everyone who never had a cap as they were', () => {
    const worn = ['seed-0', 'seed-1', 'seed-2', 'seed-3', 'seed-4'].map(
      (seed) => avatarLookOf(seed).accessory,
    )
    expect(worn).toEqual(['none', 'headphones', 'glasses', 'none', 'hair'])
  })

  it('spreads every accessory across the seeds', () => {
    const worn = new Set(SEEDS.map((seed) => avatarLookOf(seed).accessory))
    expect(worn).toEqual(new Set(Object.values(AVATAR_ACCESSORY)))
  })
})

describe('avatarFaceUriOf', () => {
  it('draws only the face, over nothing', () => {
    for (const seed of SEEDS) {
      const face = decodeURIComponent(avatarFaceUriOf(seed))
      const { bodyColor, inkColor } = avatarLookOf(seed)
      expect(face).toContain(inkColor)
      expect(face).not.toContain(bodyColor)
    }
  })

  it('keeps the face centred, so accessories in the 3D table fit over it', () => {
    for (const seed of SEEDS) {
      const face = decodeURIComponent(avatarFaceUriOf(seed))
      expect(face).not.toContain('rotate(')
    }
  })
})
