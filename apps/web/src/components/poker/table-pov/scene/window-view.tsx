import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AlwaysStencilFunc,
  FramebufferTexture,
  MathUtils,
  type Mesh,
  type MeshBasicMaterial,
  NotEqualStencilFunc,
  type Quaternion,
  ReplaceStencilOp,
  ShaderMaterial,
  type Texture,
  Vector2,
} from 'three'
import { useMotionLevel } from '../../../../hooks/use-motion-level.ts'
import { useThemeStore } from '../../../../stores/theme-store.ts'
import { cityTexture, orbTexture, skyTexture, type WindowSide } from './textures.ts'
import { GLASS, WINDOW_HEIGHT } from './window-geometry.ts'

const TRANSITION_SECONDS = 2.4
// how far the orb's sheet slides down, in glass heights, to leave it behind the towers
const SET_DROP = 0.75
// marks the pixels that show the sky, which animate by themselves and take no part in the dissolve
const SKY_STENCIL = 1

interface Sheets {
  night: MeshBasicMaterial[]
  sun: Texture
  moon: Texture
}

/** Lays out one moment of the day, from 0 (noon) to 1 (night). */
function paintSky({ night, sun, moon }: Sheets, darkness: number) {
  for (const material of night) material.opacity = MathUtils.smootherstep(darkness, 0, 1)
  // each one has its own half of the way, so one is gone before the other shows up
  sun.offset.y = MathUtils.smootherstep(darkness, 0, 0.5) * SET_DROP
  moon.offset.y = (1 - MathUtils.smootherstep(darkness, 0.5, 1)) * SET_DROP
}

const DISSOLVE_VERTEX = `
  varying vec2 at;
  void main() {
    at = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`
// the picture was taken from the screen, already tone mapped, so it goes back untouched
const DISSOLVE_FRAGMENT = `
  uniform sampler2D picture;
  uniform float opacity;
  varying vec2 at;
  void main() {
    gl_FragColor = vec4(texture2D(picture, at).rgb, opacity);
  }
`

function setUniform(material: ShaderMaterial, name: string, value: unknown) {
  const uniform = material.uniforms[name]
  if (uniform) uniform.value = value
}

interface Dissolve {
  picture: FramebufferTexture
  facing: Quaternion
  size: Vector2
  progress: number
}

/**
 * Takes the room from one theme to the other: a picture of it as it was fades over the room as it
 * is, on the same clock that moves the sky.
 *
 * @param dark - the theme to arrive at
 * @param paint - lays out the sky for a moment between day and night
 */
function ThemeTransition({ dark, paint }: { dark: boolean; paint: (darkness: number) => void }) {
  const get = useThree((state) => state.get)
  const invalidate = useThree((state) => state.invalidate)
  const { calm } = useMotionLevel()
  const darkness = useRef(dark ? 1 : 0)
  // when the clock was last read, so that slow frames do not slow the day down
  const tick = useRef(0)
  const dissolve = useRef<Dissolve | null>(null)
  const cover = useRef<Mesh>(null)
  // built by hand: declared as JSX, the uniforms would be copied and writing to them would do nothing
  const [material] = useState(
    () =>
      new ShaderMaterial({
        uniforms: { picture: { value: null }, opacity: { value: 0 } },
        vertexShader: DISSOLVE_VERTEX,
        fragmentShader: DISSOLVE_FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        stencilWrite: true,
        stencilRef: SKY_STENCIL,
        stencilFunc: NotEqualStencilFunc,
      }),
  )
  useEffect(() => () => material.dispose(), [material])

  // The store tells before React redraws, which is the last moment the old room is still there.
  useEffect(() => {
    if (calm) return
    return useThemeStore.subscribe((state, before) => {
      if (state.dark === before.dark) return
      tick.current = performance.now()
      const { gl, scene, camera } = get()
      const size = gl.getDrawingBufferSize(new Vector2())
      const picture = new FramebufferTexture(size.x, size.y)
      gl.render(scene, camera)
      gl.copyFramebufferToTexture(picture)
      dissolve.current?.picture.dispose()
      dissolve.current = { picture, size, facing: camera.quaternion.clone(), progress: 0 }
      setUniform(material, 'picture', picture)
      setUniform(material, 'opacity', 1)
      if (cover.current) cover.current.visible = true
    })
  }, [calm, get, material])

  useEffect(() => () => dissolve.current?.picture.dispose(), [])
  useLayoutEffect(() => {
    if (calm) darkness.current = dark ? 1 : 0
    paint(darkness.current)
  })
  useEffect(() => invalidate(), [dark, invalidate])

  useFrame(({ gl, camera }) => {
    const goal = dark ? 1 : 0
    const current = dissolve.current
    if (darkness.current === goal && !current) return
    const now = performance.now()
    const step = (now - tick.current) / 1000 / TRANSITION_SECONDS
    tick.current = now
    darkness.current = MathUtils.clamp(darkness.current + (dark ? step : -step), 0, 1)
    paint(darkness.current)
    if (current) {
      current.progress += step
      // the picture only lines up while the head and the window stay as they were
      const stale =
        current.facing.angleTo(camera.quaternion) > 0.002 ||
        !gl.getDrawingBufferSize(new Vector2()).equals(current.size)
      setUniform(material, 'opacity', 1 - MathUtils.smootherstep(current.progress, 0, 1))
      if (stale || current.progress >= 1) {
        current.picture.dispose()
        dissolve.current = null
        if (cover.current) cover.current.visible = false
      }
    }
    invalidate()
  })

  return (
    <mesh ref={cover} visible={false} material={material} frustumCulled={false} renderOrder={1000}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}

function Layer({
  map,
  depth,
  order,
  material,
}: {
  map: Texture
  depth: number
  order: number
  material?: (node: MeshBasicMaterial | null) => void
}) {
  return (
    // stacked by hand: the layers are too close together for sorting by distance to be trusted
    <mesh position={[0, 0, depth]} renderOrder={order}>
      <planeGeometry args={[GLASS.width, GLASS.height]} />
      {/* all see-through, to be drawn after whatever stands in front and stay behind it */}
      <meshBasicMaterial
        ref={material}
        map={map}
        transparent
        depthWrite={false}
        toneMapped={false}
        stencilWrite
        stencilRef={SKY_STENCIL}
        stencilFunc={AlwaysStencilFunc}
        stencilZPass={ReplaceStencilOp}
      />
    </mesh>
  )
}

/** What shows through the two windows, and the day turning into night when the theme changes. */
export function WindowViews({
  windowX,
  wall,
  dark,
}: {
  windowX: number
  wall: number
  dark: boolean
}) {
  const night = useRef(new Set<MeshBasicMaterial>())
  const keep = (node: MeshBasicMaterial | null) => {
    if (node) night.current.add(node)
  }
  const paint = (darkness: number) =>
    paintSky(
      { night: [...night.current], sun: orbTexture(false), moon: orbTexture(true) },
      darkness,
    )

  const views: [WindowSide, number][] = [
    ['left', -windowX],
    ['right', windowX],
  ]
  return (
    <>
      {views.map(([side, x]) => (
        <group key={side} position={[x, WINDOW_HEIGHT, wall]}>
          <Layer map={skyTexture(false, side)} depth={0.001} order={1} />
          <Layer map={skyTexture(true, side)} depth={0.002} order={2} material={keep} />
          {/* one sun and one moon between the two windows, clear of the panel on the right */}
          {side === 'left' && (
            <>
              <Layer map={orbTexture(false)} depth={0.003} order={3} />
              <Layer map={orbTexture(true)} depth={0.004} order={4} />
            </>
          )}
          <Layer map={cityTexture(false, side)} depth={0.005} order={5} />
          <Layer map={cityTexture(true, side)} depth={0.006} order={6} material={keep} />
        </group>
      ))}
      <ThemeTransition dark={dark} paint={paint} />
    </>
  )
}
