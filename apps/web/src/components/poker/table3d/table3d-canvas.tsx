import { Canvas } from '@react-three/fiber'

export default function Table3dCanvas() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <Canvas dpr={[1, 1.5]} gl={{ alpha: true }} style={{ background: 'transparent' }} />
    </div>
  )
}
