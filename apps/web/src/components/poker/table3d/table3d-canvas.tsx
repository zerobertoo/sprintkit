import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import {
  type AnimationFrameBudget,
  createAnimationFrameBudget,
} from '../../../lib/table3d/animation-frame-budget.ts'
import { EFFECT_KIND, useEffectsStore } from '../../../stores/effects-store.ts'
import { TableScene, type TableSceneProps } from './table-scene.tsx'

const tripTable3d = () => useEffectsStore.getState().trip(EFFECT_KIND.table3d)

function FrameBudgetWatch({ budget }: { budget: AnimationFrameBudget }) {
  // A negative priority runs before the cards mark this frame, without taking over rendering.
  useFrame((_, deltaSeconds) => {
    if (budget.record(deltaSeconds * 1000)) tripTable3d()
  }, -1)
  return null
}

// A lost context leaves the canvas blank; the room falls back to 2D and stays there.
function ContextLossWatch() {
  const canvas = useThree((state) => state.gl.domElement)
  useEffect(() => {
    canvas.addEventListener('webglcontextlost', tripTable3d)
    return () => canvas.removeEventListener('webglcontextlost', tripTable3d)
  }, [canvas])
  return null
}

// Renders on demand: on a resize, a theme or camera change, and frame by frame only while a card moves.
export default function Table3dCanvas(props: Omit<TableSceneProps, 'onAnimatingFrame'>) {
  const [budget] = useState(createAnimationFrameBudget)
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <Canvas
        frameloop="demand"
        flat
        dpr={[1, 1.5]}
        gl={{ alpha: true }}
        style={{ background: 'transparent' }}
      >
        <FrameBudgetWatch budget={budget} />
        <ContextLossWatch />
        <TableScene {...props} onAnimatingFrame={budget.markAnimating} />
      </Canvas>
    </div>
  )
}
