import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { EFFECT_KIND, useEffectsStore } from '../../../stores/effects-store.ts'

const tripRenderingFailure = () => useEffectsStore.getState().trip(EFFECT_KIND.table3dFailure)

// A lost context leaves the canvas blank; the room falls back to 2D and stays there.
export function ContextLossWatch() {
  const canvas = useThree((state) => state.gl.domElement)
  // Removed on unmount: disposing the renderer loses the context on purpose.
  useEffect(() => {
    canvas.addEventListener('webglcontextlost', tripRenderingFailure)
    return () => canvas.removeEventListener('webglcontextlost', tripRenderingFailure)
  }, [canvas])
  return null
}
