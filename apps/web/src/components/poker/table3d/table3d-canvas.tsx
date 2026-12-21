import { Canvas } from '@react-three/fiber'
import { TableScene, type TableSceneProps } from './table-scene.tsx'

// Renders on demand: on a resize, a theme or camera change, and frame by frame only while a card moves.
export default function Table3dCanvas(props: TableSceneProps) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <Canvas
        frameloop="demand"
        flat
        dpr={[1, 1.5]}
        gl={{ alpha: true }}
        style={{ background: 'transparent' }}
      >
        <TableScene {...props} />
      </Canvas>
    </div>
  )
}
