import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { CanvasTexture, SRGBColorSpace, type Texture } from 'three'
import { CARD_FACE_FONT, drawCardBack, drawCardFace } from '../../../lib/table3d/card-textures.ts'

const MAX_ANISOTROPY = 8

export interface CardTextures {
  face: (value: string) => Texture
  back: () => Texture
}

function cardTexture(canvas: HTMLCanvasElement, anisotropy: number): Texture {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  // The cards lie flat under a tilted camera; anisotropic filtering keeps the value sharp at that angle.
  texture.anisotropy = anisotropy
  return texture
}

function useCardFontReady(): boolean {
  const [ready, setReady] = useState(() => document.fonts.check(CARD_FACE_FONT))
  useEffect(() => {
    if (ready) return
    let active = true
    document.fonts
      .load(CARD_FACE_FONT)
      .then(() => {
        if (active) setReady(true)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [ready])
  return ready
}

/**
 * Card faces and the back for one theme, drawn once per value and kept until the theme changes, the
 * card font finishes loading (the faces are drawn again in DM Mono) or the scene goes away.
 */
export function useCardTextures(dark: boolean, deckValues: readonly string[]): CardTextures {
  const fontReady = useCardFontReady()
  const anisotropy = useThree((state) =>
    Math.min(MAX_ANISOTROPY, state.gl.capabilities.getMaxAnisotropy()),
  )
  const invalidate = useThree((state) => state.invalidate)
  const cache = useMemo(() => {
    const textures = new Map<string, Texture>()
    let back: Texture | null = null
    return {
      face(value: string) {
        let texture = textures.get(value)
        if (!texture) {
          texture = cardTexture(drawCardFace(value, dark), anisotropy)
          textures.set(value, texture)
        }
        return texture
      },
      back() {
        back ??= cardTexture(drawCardBack(dark), anisotropy)
        return back
      },
      // Frees the GPU copies but keeps the canvases: three uploads a disposed texture again if it is
      // still drawn, which is what happens when StrictMode runs the effect twice.
      dispose() {
        for (const texture of textures.values()) texture.dispose()
        back?.dispose()
      },
    }
  }, [dark, anisotropy, fontReady])
  const gl = useThree((state) => state.gl)
  useEffect(() => {
    invalidate()
    return () => cache.dispose()
  }, [cache, invalidate])
  // Uploading at the reveal stalls the first flip for seconds on a software renderer. A new list
  // with the same cards only asks three for textures it already has.
  useEffect(() => {
    for (const value of deckValues) gl.initTexture(cache.face(value))
    gl.initTexture(cache.back())
  }, [cache, deckValues, gl])
  return cache
}
