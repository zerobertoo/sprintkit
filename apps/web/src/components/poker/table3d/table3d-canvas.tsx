import { Canvas } from '@react-three/fiber'
import type { Table3dCamera } from '../../../lib/table3d/table-layout.ts'
import { TableScene } from './table-scene.tsx'

// Nothing in the scene moves yet, so it renders only when the size, the theme or the camera change.
export default function Table3dCanvas({ camera }: { camera: Table3dCamera }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <Canvas
        frameloop="demand"
        flat
        dpr={[1, 1.5]}
        gl={{ alpha: true }}
        style={{ background: 'transparent' }}
      >
        <TableScene camera={camera} />
      </Canvas>
    </div>
  )
}
