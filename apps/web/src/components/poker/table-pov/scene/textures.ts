import { invalidate } from '@react-three/fiber'
import { WALL_PICTURE_SLOTS, WALL_PICTURES_ROUTE, type WallPictureSlot } from '@sprintkit/shared'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { avatarFaceUriOf } from '../../../../lib/avatar.ts'
import { coverCrop } from '../../../../lib/table-pov/cover-crop.ts'
import { createGpuCache } from '../../../../lib/table-pov/gpu-cache.ts'
import { paintWhenFontReady } from '../../../../lib/table-pov/paint-when-font-ready.ts'
import { useWallPictureStore } from '../../../../stores/wall-picture-store.ts'

const cache = createGpuCache<CanvasTexture>()

const BRAND_FONT = '600 74px "DM Sans", sans-serif'

// A fixed sequence, so the grain looks the same on every visit.
function sequence(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

function canvasTexture(
  key: string,
  width: number,
  height: number,
  paint: (context: CanvasRenderingContext2D) => void,
): CanvasTexture {
  return cache.get(key, () => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (context) paint(context)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    return texture
  })
}

export function feltTexture(
  color: string,
  brand: string,
  dark: boolean,
  onRepainted: () => void,
): CanvasTexture {
  // Cream ink disappears into the light theme's pale felt.
  const ink = dark ? '245,238,215' : '35,66,50'
  return canvasTexture(`felt:${color}`, 1024, 1024, (context) => {
    const paint = () => {
      const random = sequence(7)
      context.fillStyle = color
      context.fillRect(0, 0, 1024, 1024)
      for (let speck = 0; speck < 50000; speck += 1) {
        context.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'
        context.fillRect(random() * 1024, random() * 1024, 2, 2)
      }
      context.strokeStyle = `rgba(${ink},0.3)`
      context.lineWidth = 5
      context.beginPath()
      context.arc(512, 512, 372, 0, Math.PI * 2)
      context.stroke()
      context.fillStyle = `rgba(${ink},0.2)`
      context.font = BRAND_FONT
      context.textAlign = 'center'
      context.fillText(brand, 512, 536)
    }
    paintWhenFontReady(document.fonts, BRAND_FONT, paint, () => {
      const texture = cache.peek(`felt:${color}`)
      if (texture) texture.needsUpdate = true
      onRepainted()
    })
  })
}

/** Grain that runs along x; with `planks`, floor boards of slightly different tones. */
export function woodTexture(color: string, repeat: number, planks = 0): CanvasTexture {
  const texture = canvasTexture(`wood:${color}:${repeat}:${planks}`, 512, 512, (context) => {
    const random = sequence(11)
    context.fillStyle = color
    context.fillRect(0, 0, 512, 512)
    const board = 512 / Math.max(1, planks)
    for (let plank = 0; plank < planks; plank += 1) {
      context.fillStyle = random() > 0.5 ? '#ffe9c4' : '#2a1608'
      context.globalAlpha = random() * 0.12
      context.fillRect(0, plank * board, 512, board)
    }
    context.strokeStyle = '#2a1608'
    for (let streak = 0; streak < 90; streak += 1) {
      const y = random() * 512
      context.globalAlpha = 0.05 + random() * 0.1
      context.lineWidth = 1 + random() * 2
      context.beginPath()
      context.moveTo(0, y)
      context.bezierCurveTo(170, y + random() * 12 - 6, 340, y + random() * 12 - 6, 512, y)
      context.stroke()
    }
    context.globalAlpha = 0.4
    context.lineWidth = 2
    for (let plank = 0; plank < planks; plank += 1) {
      const y = plank * board
      context.beginPath()
      context.moveTo(0, y)
      context.lineTo(512, y)
      context.moveTo((plank * 197) % 512, y)
      context.lineTo((plank * 197) % 512, y + board)
      context.stroke()
    }
  })
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(repeat, repeat)
  return texture
}

/** The rug under the table, stretched to its oval by the mesh. */
export function rugTexture(dark: boolean): CanvasTexture {
  return canvasTexture(`rug:${dark}`, 1024, 1024, (context) => {
    const field = dark ? '#5a3d48' : '#a8605a'
    const cream = dark ? '#8d7458' : '#e7cfa3'
    const deep = dark ? '#3f2a36' : '#7f3f44'
    const ring = (radius: number, width: number, color: string) => {
      context.strokeStyle = color
      context.lineWidth = width
      context.beginPath()
      context.arc(512, 512, radius, 0, Math.PI * 2)
      context.stroke()
    }
    context.fillStyle = field
    context.fillRect(0, 0, 1024, 1024)
    ring(497, 30, deep)
    ring(466, 14, cream)
    ring(428, 54, deep)
    ring(391, 8, cream)
    context.fillStyle = cream
    context.globalAlpha = 0.55
    for (let diamond = 0; diamond < 72; diamond += 1) {
      context.save()
      context.translate(512, 512)
      context.rotate((diamond / 72) * Math.PI * 2)
      context.beginPath()
      context.moveTo(0, -442)
      context.lineTo(8, -428)
      context.lineTo(0, -414)
      context.lineTo(-8, -428)
      context.fill()
      context.restore()
    }
    context.globalAlpha = 1
    const random = sequence(5)
    for (let speck = 0; speck < 26000; speck += 1) {
      context.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'
      context.fillRect(random() * 1024, random() * 1024, 3, 3)
    }
  })
}

export function cardBackTexture(dark: boolean): CanvasTexture {
  return canvasTexture(`card-back:${dark}`, 128, 186, (context) => {
    context.fillStyle = dark ? '#35695a' : '#2f6f5e'
    context.beginPath()
    context.roundRect(2, 2, 124, 182, 14)
    context.fill()
    context.strokeStyle = 'rgba(245,238,215,0.7)'
    context.lineWidth = 4
    context.beginPath()
    context.roundRect(12, 12, 104, 162, 8)
    context.stroke()
    context.save()
    context.clip()
    context.lineWidth = 1.5
    context.strokeStyle = 'rgba(245,238,215,0.28)'
    for (let line = -186; line < 310; line += 18) {
      context.beginPath()
      context.moveTo(line, 0)
      context.lineTo(line + 186, 186)
      context.moveTo(line + 186, 0)
      context.lineTo(line, 186)
      context.stroke()
    }
    context.restore()
    context.fillStyle = '#d9b25f'
    context.beginPath()
    context.moveTo(64, 63)
    context.lineTo(88, 93)
    context.lineTo(64, 123)
    context.lineTo(40, 93)
    context.fill()
  })
}

/** The avatar's eyes and mouth; the image arrives later, so the caller says how to redraw. */
export function faceTexture(seed: string, onPainted: () => void): CanvasTexture {
  return canvasTexture(`face:${seed}`, 256, 256, (context) => {
    const image = new Image()
    image.onload = () => {
      // The face sits in the middle of the avatar; the margin around it is cut away.
      context.drawImage(image, -96, -96, 448, 448)
      const texture = cache.peek(`face:${seed}`)
      if (texture) texture.needsUpdate = true
      onPainted()
    }
    image.src = avatarFaceUriOf(seed)
  })
}

export function boardTexture(): CanvasTexture {
  return canvasTexture('board', 768, 448, (context) => {
    const notes = ['#f6d86b', '#9fd3c2', '#f2b5a0', '#c7bfee']
    const random = sequence(3)
    context.fillStyle = '#f7f5ee'
    context.fillRect(0, 0, 768, 448)
    context.font = '600 34px "DM Sans", sans-serif'
    context.strokeStyle = 'rgba(60,82,72,0.35)'
    context.lineWidth = 3
    for (const x of [256, 512]) {
      context.beginPath()
      context.moveTo(x, 24)
      context.lineTo(x + random() * 6 - 3, 424)
      context.stroke()
    }
    const columns = [
      { title: 'To do', rows: 3 },
      { title: 'Doing', rows: 2 },
      { title: 'Done', rows: 3 },
    ]
    columns.forEach(({ title, rows }, column) => {
      context.fillStyle = '#3c5248'
      context.fillText(title, 40 + column * 256, 56)
      context.fillRect(40 + column * 256, 72, context.measureText(title).width, 4)
      for (let row = 0; row < rows; row += 1) {
        for (let note = 0; note < ((row + column) % 2) + 1; note += 1) {
          context.save()
          context.translate(82 + column * 256 + note * 108, 144 + row * 108)
          context.rotate((random() - 0.5) * 0.12)
          context.fillStyle = 'rgba(0,0,0,0.14)'
          context.fillRect(-43, -38, 94, 88)
          context.fillStyle = notes[(row * 2 + column + note) % notes.length] ?? '#f6d86b'
          context.fillRect(-46, -44, 92, 88)
          context.strokeStyle = 'rgba(40,40,60,0.55)'
          context.lineWidth = 3
          for (let line = 0; line < 3; line += 1) {
            const y = -14 + line * 18
            context.beginPath()
            context.moveTo(-34, y)
            for (let x = -34; x < 30 - line * 12; x += 8) context.lineTo(x, y + random() * 5 - 2.5)
            context.stroke()
          }
          context.fillStyle = column === 2 ? '#2f6f5e' : '#c0473a'
          context.beginPath()
          context.arc(0, -34, 6, 0, Math.PI * 2)
          context.fill()
          context.restore()
        }
      }
    })
  })
}

const WARM = { sky: '#f2d9b8', hill: '#2f6f5e', sun: '#e2784a' }
const COOL = { sky: '#b9d8e8', hill: '#4f6a93', sun: '#f6d86b' }

const WALL_PICTURE_CANVASES = {
  landscape: { width: 768, height: 508, colors: WARM },
  portrait: { width: 448, height: 576, colors: COOL },
  square: { width: 576, height: 576, colors: COOL },
  panorama: { width: 1408, height: 512, colors: WARM },
}

const requestedEditions = new Map<WallPictureSlot, number | null>()

/** Draws the artwork over whatever the picture shows, once it arrives. */
function drawArtwork(
  slot: WallPictureSlot,
  context: CanvasRenderingContext2D,
  edition: number | null,
) {
  const { width, height } = WALL_PICTURE_CANVASES[slot]
  requestedEditions.set(slot, edition)
  const image = new Image()
  image.onerror = () => requestedEditions.delete(slot)
  image.onload = () => {
    // an older request can answer after a newer one
    if (requestedEditions.get(slot) !== edition) return
    const crop = coverCrop(image.naturalWidth, image.naturalHeight, width, height)
    context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height)
    const texture = cache.peek(`wall-picture:${slot}`)
    if (texture) texture.needsUpdate = true
    // the cache outlives the 3D view, so wake whichever canvas is on screen by then
    invalidate()
  }
  // the edition in the address keeps the page from reusing the picture it already holds
  const query = edition === null ? '' : `?edition=${edition}`
  image.src = `${WALL_PICTURES_ROUTE}/${slot}${query}`
}

export function reloadWallPictures(edition: number) {
  for (const slot of WALL_PICTURE_SLOTS) {
    const texture = cache.peek(`wall-picture:${slot}`)
    const context = (texture?.image as HTMLCanvasElement | undefined)?.getContext('2d')
    if (context && requestedEditions.get(slot) !== edition) drawArtwork(slot, context, edition)
  }
}

/** A drawn landscape that stays up until, or unless, the artwork of the week arrives. */
export function wallPictureTexture(slot: WallPictureSlot): CanvasTexture {
  const { width, height, colors } = WALL_PICTURE_CANVASES[slot]
  const key = `wall-picture:${slot}`
  return canvasTexture(key, width, height, (context) => {
    context.fillStyle = colors.sky
    context.fillRect(0, 0, width, height)
    context.fillStyle = colors.sun
    context.beginPath()
    context.arc(width * 0.66, height * 0.31, Math.min(width, height) * 0.14, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = colors.hill
    context.beginPath()
    context.moveTo(0, height)
    context.lineTo(0, height * 0.69)
    context.quadraticCurveTo(width * 0.31, height * 0.41, width * 0.62, height * 0.72)
    context.quadraticCurveTo(width * 0.82, height * 0.56, width, height * 0.66)
    context.lineTo(width, height)
    context.fill()

    drawArtwork(slot, context, useWallPictureStore.getState().edition)
  })
}

export type WindowSide = 'left' | 'right'

// each window looks its own way, so no cloud or tower shows twice
const VIEW_SEEDS: Record<WindowSide, number> = { left: 19, right: 47 }
const CLOUDS: Record<WindowSide, readonly (readonly [number, number, number])[]> = {
  left: [
    [230, 190, 1],
    [820, 100, 0.65],
  ],
  right: [
    [380, 80, 0.55],
    [860, 290, 0.8],
  ],
}

/** A row of towers standing on the bottom edge of the view. */
function paintSkyline(
  context: CanvasRenderingContext2D,
  random: () => number,
  layer: { body: string; glass: string; lit: number; tallest: number },
) {
  let x = -20 - random() * 40
  while (x < 1024) {
    const width = 58 + random() * 62
    const height = layer.tallest * (0.4 + random() * 0.6)
    const top = 768 - height
    context.fillStyle = layer.body
    context.fillRect(x, top, width, height)
    const roof = random()
    if (roof < 0.3) context.fillRect(x + width * 0.2, top - 18, width * 0.6, 18)
    else if (roof < 0.5) context.fillRect(x + width / 2 - 2, top - 46, 4, 46)
    else if (roof < 0.62) {
      context.beginPath()
      context.moveTo(x, top)
      context.lineTo(x + width / 2, top - 34)
      context.lineTo(x + width, top)
      context.fill()
    }
    context.fillStyle = layer.glass
    for (let row = top + 16; row < 750; row += 28) {
      for (let column = x + 10; column < x + width - 16; column += 22) {
        if (random() < layer.lit) context.fillRect(column, row, 10, 15)
      }
    }
    x += width + 4 + random() * 10
  }
}

function paintCloud(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  context.beginPath()
  for (const [dx, dy, radius] of [
    [-60, 12, 34],
    [-18, -8, 48],
    [34, 2, 40],
    [72, 16, 28],
  ] as const) {
    context.moveTo(x + dx * size + radius * size, y + dy * size)
    context.arc(x + dx * size, y + dy * size, radius * size, 0, Math.PI * 2)
  }
  context.fill()
}

/** Painted on a 1024 by 768 sheet, kept smaller to spare memory. */
function viewTexture(
  key: string,
  paint: (context: CanvasRenderingContext2D) => void,
): CanvasTexture {
  return canvasTexture(key, 768, 576, (context) => {
    context.scale(0.75, 0.75)
    paint(context)
  })
}

export function skyTexture(dark: boolean, side: WindowSide): CanvasTexture {
  return viewTexture(`sky:${side}:${dark}`, (context) => {
    const random = sequence(VIEW_SEEDS[side])
    const gradient = context.createLinearGradient(0, 0, 0, 768)
    gradient.addColorStop(0, dark ? '#0b1330' : '#7fbbe6')
    gradient.addColorStop(1, dark ? '#38406b' : '#f3ead6')
    context.fillStyle = gradient
    context.fillRect(0, 0, 1024, 768)
    if (dark) {
      context.fillStyle = 'rgba(255,248,225,0.8)'
      for (let star = 0; star < 90; star += 1) {
        context.fillRect(random() * 1024, random() * 380, 3, 3)
      }
      return
    }
    context.fillStyle = 'rgba(255,255,255,0.9)'
    for (const [x, y, size] of CLOUDS[side]) paintCloud(context, x, y, size)
  })
}

/** The towers and trees alone, so that whatever sets goes down behind them. */
export function cityTexture(dark: boolean, side: WindowSide): CanvasTexture {
  return viewTexture(`city:${side}:${dark}`, (context) => {
    const random = sequence(VIEW_SEEDS[side] * 3)
    paintSkyline(context, random, {
      body: dark ? '#232c4c' : '#b3c4d4',
      glass: dark ? 'rgba(255,217,138,0.45)' : '#cddbe6',
      lit: dark ? 0.3 : 0.7,
      tallest: 430,
    })
    paintSkyline(context, random, {
      body: dark ? '#121829' : '#7d94ab',
      glass: dark ? '#ffd98a' : '#e4eef4',
      lit: dark ? 0.45 : 0.8,
      tallest: 290,
    })
    context.fillStyle = dark ? '#0f1f1c' : '#6f9a68'
    for (let tree = 0; tree < 26; tree += 1) {
      context.beginPath()
      context.arc(
        tree * 42 + random() * 20,
        760 + random() * 12,
        26 + random() * 22,
        0,
        Math.PI * 2,
      )
      context.fill()
    }
  })
}

/** The sun or the moon on a clear sheet the size of the glass; moving the sheet moves it. */
export function orbTexture(night: boolean): CanvasTexture {
  return viewTexture(`orb:${night}`, (context) => {
    const x = 620
    const y = 215
    const glow = context.createRadialGradient(x, y, 40, x, y, 130)
    glow.addColorStop(0, night ? 'rgba(220,230,255,0.28)' : 'rgba(255,214,110,0.6)')
    glow.addColorStop(1, 'rgba(255,230,160,0)')
    context.fillStyle = glow
    context.fillRect(x - 130, y - 130, 260, 260)
    context.fillStyle = night ? '#f3ecd2' : '#ffd24f'
    context.beginPath()
    context.arc(x, y, night ? 50 : 56, 0, Math.PI * 2)
    context.fill()
    if (!night) return
    // the bite that makes it a crescent, cut out rather than painted over the sky
    context.globalCompositeOperation = 'destination-out'
    context.beginPath()
    context.arc(x - 24, y - 16, 44, 0, Math.PI * 2)
    context.fill()
  })
}

const DIAL_FONT = '700 72px "DM Sans", sans-serif'

export function clockDialTexture(onRepainted: () => void): CanvasTexture {
  return canvasTexture('clock-dial', 512, 512, (context) => {
    const paint = () => {
      const age = context.createRadialGradient(256, 256, 60, 256, 256, 256)
      age.addColorStop(0, '#f4efe0')
      age.addColorStop(1, '#ddd0ae')
      context.fillStyle = age
      context.fillRect(0, 0, 512, 512)
      context.strokeStyle = '#2b2118'
      for (let minute = 0; minute < 60; minute += 1) {
        const quarter = minute % 15 === 0
        const hour = minute % 5 === 0 && !quarter
        context.save()
        context.translate(256, 256)
        context.rotate((minute / 60) * Math.PI * 2)
        context.lineWidth = hour ? 11 : 4
        context.beginPath()
        context.moveTo(0, hour ? -208 : -228)
        context.lineTo(0, -242)
        context.stroke()
        context.restore()
      }
      context.fillStyle = '#2b2118'
      context.font = DIAL_FONT
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText('12', 256, 72)
      context.fillText('3', 444, 259)
      context.fillText('6', 256, 446)
      context.fillText('9', 68, 259)
    }
    paintWhenFontReady(document.fonts, DIAL_FONT, paint, () => {
      const texture = cache.peek('clock-dial')
      if (texture) texture.needsUpdate = true
      onRepainted()
    })
  })
}

// the lit bars of each figure, in the usual a to g naming of a seven segment display
const LIT_SEGMENTS = [
  'abcdef',
  'bc',
  'abdeg',
  'abcdg',
  'bcfg',
  'acdfg',
  'acdefg',
  'abc',
  'abcdefg',
  'abcdfg',
]

const SEGMENT_BARS = [
  ['a', 37, 6, 'across'],
  ['b', 68, 33, 'down'],
  ['c', 68, 87, 'down'],
  ['d', 37, 114, 'across'],
  ['e', 6, 87, 'down'],
  ['f', 6, 33, 'down'],
  ['g', 37, 60, 'across'],
] as const

function paintFigure(context: CanvasRenderingContext2D, figure: number, x: number, y: number) {
  for (const [segment, centerX, centerY, direction] of SEGMENT_BARS) {
    const lit = LIT_SEGMENTS[figure]?.includes(segment)
    context.save()
    context.translate(x + centerX, y + centerY)
    if (direction === 'down') context.rotate(Math.PI / 2)
    context.fillStyle = lit ? '#8df2b4' : 'rgba(141,242,180,0.09)'
    context.shadowColor = '#3ddc84'
    context.shadowBlur = lit ? 14 : 0
    context.beginPath()
    context.moveTo(-28, 0)
    context.lineTo(-21, -7)
    context.lineTo(21, -7)
    context.lineTo(28, 0)
    context.lineTo(21, 7)
    context.lineTo(-21, 7)
    context.closePath()
    context.fill()
    context.restore()
  }
}

export function digitalClockTexture(time: string, date: string): CanvasTexture {
  // one texture repainted on each new minute: a key per time would pile up in the cache
  const texture = canvasTexture('digital-clock', 512, 216, () => {})
  const context = (texture.image as HTMLCanvasElement).getContext('2d')
  const shown = `${date} ${time}`
  if (context && texture.userData.shown !== shown) {
    context.fillStyle = '#0c1410'
    context.fillRect(0, 0, 512, 216)
    context.fillStyle = '#6fbf8f'
    context.font = '600 34px "DM Sans", sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(date, 256, 40)
    const [hours = '', minutes = ''] = time.split(':')
    const places = [60, 152, 286, 378]
    for (const [place, figure] of [...hours, ...minutes].entries()) {
      paintFigure(context, Number(figure), places[place] ?? 0, 76)
    }
    context.fillStyle = '#8df2b4'
    context.fillRect(249, 108, 14, 14)
    context.fillRect(249, 150, 14, 14)
    texture.userData.shown = shown
    texture.needsUpdate = true
  }
  return texture
}

/** The inside of the lamp shade, brightest up by the bulb. */
export function lampShadeTexture(): CanvasTexture {
  return canvasTexture('lamp-shade', 4, 128, (context) => {
    const gradient = context.createLinearGradient(0, 0, 0, 128)
    gradient.addColorStop(0, '#fbe3a6')
    gradient.addColorStop(1, '#a8772c')
    context.fillStyle = gradient
    context.fillRect(0, 0, 4, 128)
  })
}

export function lampGlowTexture(): CanvasTexture {
  return canvasTexture('lamp-glow', 128, 128, (context) => {
    const gradient = context.createRadialGradient(64, 64, 6, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(255,214,130,0.55)')
    gradient.addColorStop(1, 'rgba(255,214,130,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
  })
}
