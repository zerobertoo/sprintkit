import {
  type Camera,
  FramebufferTexture,
  LinearFilter,
  MathUtils,
  Matrix4,
  NotEqualStencilFunc,
  PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three'

// the six ways out of the viewer's head, each with the way up that keeps it unambiguous
const DIRECTIONS: { toward: [number, number, number]; up: [number, number, number] }[] = [
  { toward: [1, 0, 0], up: [0, 1, 0] },
  { toward: [-1, 0, 0], up: [0, 1, 0] },
  { toward: [0, 1, 0], up: [0, 0, 1] },
  { toward: [0, -1, 0], up: [0, 0, 1] },
  { toward: [0, 0, 1], up: [0, 1, 0] },
  { toward: [0, 0, -1], up: [0, 1, 0] },
]
const VERTEX = `
  varying vec3 spot;
  void main() {
    vec4 ray = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
    spot = cameraPosition + transpose(mat3(viewMatrix)) * (ray.xyz / ray.w);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

// the pictures were taken from the screen, already tone mapped, so they go back untouched.
// Whatever the first view saw keeps its sharper picture; the rest comes from the six around.
const FRAGMENT = `
  uniform sampler2D screen;
  uniform mat4 screenLens;
  ${DIRECTIONS.map((_, index) => `uniform sampler2D around${index};`).join('\n  ')}
  uniform mat4 lenses[${DIRECTIONS.length}];
  uniform float opacity;
  varying vec3 spot;
  bool within(vec4 seen) {
    return seen.w > 0.0 && max(abs(seen.x), abs(seen.y)) <= seen.w;
  }
  void main() {
    vec3 colour = vec3(0.0);
    vec4 seen;
    ${DIRECTIONS.map(
      (_, index) => `seen = lenses[${index}] * vec4(spot, 1.0);
    if (within(seen)) colour = texture2D(around${index}, seen.xy / seen.w * 0.5 + 0.5).rgb;`,
    ).join('\n    ')}
    seen = screenLens * vec4(spot, 1.0);
    if (within(seen)) colour = texture2D(screen, seen.xy / seen.w * 0.5 + 0.5).rgb;
    gl_FragColor = vec4(colour, opacity);
  }
`

/** The room as it was: what was on screen, and everything around the viewer's head. */
export interface RoomPicture {
  screen: FramebufferTexture
  around: FramebufferTexture[]
  screenLens: Matrix4
  lenses: Matrix4[]
}

export function createDissolveMaterial(skyStencil: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      screen: { value: null },
      screenLens: { value: new Matrix4() },
      ...Object.fromEntries(DIRECTIONS.map((_, index) => [`around${index}`, { value: null }])),
      lenses: { value: DIRECTIONS.map(() => new Matrix4()) },
      opacity: { value: 0 },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    stencilWrite: true,
    stencilRef: skyStencil,
    stencilFunc: NotEqualStencilFunc,
  })
}

function setUniform(material: ShaderMaterial, name: string, value: unknown) {
  const uniform = material.uniforms[name]
  if (uniform) uniform.value = value
}

function copyScreen(gl: WebGLRenderer, width: number, height: number): FramebufferTexture {
  const texture = new FramebufferTexture(width, height)
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  gl.copyFramebufferToTexture(texture)
  return texture
}

function viewThrough(camera: Camera): Matrix4 {
  camera.updateMatrixWorld()
  return new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
}

/**
 * Photographs the room through the canvas itself, so that the shaders already compiled are reused.
 * A cover still fading is part of what gets photographed, in every direction.
 *
 * @param gl - its canvas is drawn over, ending with the view on screen
 * @param scene - the room, still in the theme being left
 * @param camera - the viewer's head
 * @returns the textures, to be freed with `disposeRoomPicture`
 */
export function takeRoomPicture(gl: WebGLRenderer, scene: Scene, camera: Camera): RoomPicture {
  const css = gl.getSize(new Vector2())
  const ratio = gl.getPixelRatio()
  // rounded down like the canvas itself, so the copy never reaches past it
  const pixels = Math.floor(Math.min(css.x, css.y) * ratio)
  const shadowsUpdate = gl.shadowMap.autoUpdate
  gl.shadowMap.autoUpdate = false
  gl.setViewport(0, 0, pixels / ratio, pixels / ratio)
  const lens = new PerspectiveCamera(90, 1, 0.05, 60)
  const lenses: Matrix4[] = []
  const around = DIRECTIONS.map(({ toward, up }) => {
    lens.position.copy(camera.position)
    lens.up.set(...up)
    lens.lookAt(new Vector3(...toward).add(camera.position))
    lenses.push(viewThrough(lens))
    gl.render(scene, lens)
    return copyScreen(gl, pixels, pixels)
  })
  gl.setViewport(0, 0, css.x, css.y)
  gl.shadowMap.autoUpdate = shadowsUpdate

  const size = gl.getDrawingBufferSize(new Vector2())
  gl.render(scene, camera)
  const screen = copyScreen(gl, size.x, size.y)
  return { screen, screenLens: viewThrough(camera), around, lenses }
}

export function showRoomPicture(material: ShaderMaterial, picture: RoomPicture) {
  setUniform(material, 'screen', picture.screen)
  setUniform(material, 'screenLens', picture.screenLens)
  picture.around.forEach((texture, index) => {
    setUniform(material, `around${index}`, texture)
  })
  setUniform(material, 'lenses', picture.lenses)
  setUniform(material, 'opacity', 1)
}

/** Fades the picture away as `progress` goes from 0 to 1. */
export function fadeRoomPicture(material: ShaderMaterial, progress: number) {
  setUniform(material, 'opacity', 1 - MathUtils.smootherstep(progress, 0, 1))
}

export function disposeRoomPicture({ screen, around }: RoomPicture) {
  for (const texture of [screen, ...around]) texture.dispose()
}
