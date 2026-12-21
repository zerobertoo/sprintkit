import { Canvas } from '@react-three/fiber'
import type { PokerRoomView } from '@sprintkit/shared'
import { LocateFixed } from 'lucide-react'
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react'
import { useCopy } from '../../../hooks/use-copy.ts'
import { useMotionLevel } from '../../../hooks/use-motion-level.ts'
import { useTabVisible } from '../../../hooks/use-tab-visible.ts'
import {
  lookAfterDrag,
  lookAfterKey,
  parallaxLook,
  RECENTRE_KEY,
} from '../../../lib/table-pov/camera.ts'
import { EFFECT_KIND, useEffectsStore } from '../../../stores/effects-store.ts'
import { useThemeStore } from '../../../stores/theme-store.ts'
import { Button } from '../../ui/button.tsx'
import { createPovControls } from './pov-controls.ts'
import { CameraRig } from './scene/camera-rig.tsx'
import { PovRoom } from './scene/room.tsx'
import { PovTable } from './scene/table.tsx'

export interface PovStageProps {
  view: PokerRoomView
  height: number
}

function Lights({ dark }: { dark: boolean }) {
  return (
    <>
      <hemisphereLight args={['#fff4dc', dark ? '#1a140f' : '#8a7560', dark ? 1.1 : 1.8]} />
      <directionalLight position={[2, 4, 4]} intensity={dark ? 0.5 : 0.8} />
      <spotLight
        position={[0, 2.7, 0]}
        angle={1.2}
        penumbra={0.8}
        decay={0}
        intensity={dark ? 2.2 : 0.9}
        color="#ffe3ad"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
    </>
  )
}

// Loaded on demand, like the rest of three: a room that stays in 2D never downloads it.
export default function PovStage({ view, height }: PovStageProps) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  const tabVisible = useTabVisible()
  const dark = useThemeStore((state) => state.dark)
  const count = view.participants.length
  const stage = useRef<HTMLElement>(null)
  const dragFrom = useRef<{ x: number; y: number } | null>(null)
  // The attribute lets the browser test read the turn of the head without comparing pixels only.
  const [controls] = useState(() =>
    createPovControls((look) => {
      if (stage.current) stage.current.dataset.lookYaw = look.yaw.toFixed(2)
    }),
  )

  useEffect(() => {
    const release = () => {
      dragFrom.current = null
    }
    window.addEventListener('pointerup', release)
    return () => window.removeEventListener('pointerup', release)
  }, [])

  function handleKeyDown(event: KeyboardEvent) {
    // A control inside the stage keeps its own arrow keys.
    if (event.target !== event.currentTarget) return
    const look = lookAfterKey(controls.look, event.key)
    if (!look) return
    event.preventDefault()
    controls.setLook(look)
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const from = dragFrom.current
    if (from) {
      controls.setLook(lookAfterDrag(controls.look, event.clientX - from.x, event.clientY - from.y))
      dragFrom.current = { x: event.clientX, y: event.clientY }
      return
    }
    if (event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    controls.setParallax(
      parallaxLook(
        ((event.clientX - box.left) / box.width) * 2 - 1,
        1 - ((event.clientY - box.top) / box.height) * 2,
      ),
    )
  }

  return (
    <section
      ref={stage}
      data-pov-stage
      data-look-yaw="0.00"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the stage takes the arrow keys, so it has to be focusable
      tabIndex={0}
      aria-label={copy.pov.stage}
      className="relative w-full cursor-grab touch-none overflow-hidden select-none focus-visible:-outline-offset-2 active:cursor-grabbing"
      style={{ height }}
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => {
        if (event.target instanceof HTMLCanvasElement) {
          dragFrom.current = { x: event.clientX, y: event.clientY }
        }
      }}
      onPointerMove={handlePointerMove}
    >
      <div aria-hidden="true" className="absolute inset-0">
        <Canvas
          shadows
          dpr={[1, 1.5]}
          frameloop={calm ? 'demand' : tabVisible ? 'always' : 'never'}
          camera={{ near: 0.05, far: 60 }}
          onCreated={({ gl }) =>
            gl.domElement.addEventListener('webglcontextlost', () =>
              useEffectsStore.getState().trip(EFFECT_KIND.table3dFailure),
            )
          }
        >
          <CameraRig count={count} controls={controls} calm={calm} />
          <Lights dark={dark} />
          <PovRoom count={count} dark={dark} />
          <PovTable count={count} dark={dark} brand={copy.brand} />
        </Canvas>
      </div>
      <Button
        variant="outline"
        size="icon"
        className="absolute right-4 bottom-4 rounded-full bg-surface"
        aria-label={copy.pov.recentre}
        title={copy.pov.recentre}
        onClick={() => {
          const look = lookAfterKey(controls.look, RECENTRE_KEY)
          if (look) controls.setLook(look)
        }}
      >
        <LocateFixed className="size-4" aria-hidden="true" />
      </Button>
    </section>
  )
}
