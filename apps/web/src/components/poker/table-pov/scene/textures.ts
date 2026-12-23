import { invalidate } from '@react-three/fiber'
import { WALL_PICTURES_ROUTE, type WallPictureSlot } from '@sprintkit/shared'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { avatarFaceUriOf } from '../../../../lib/avatar.ts'
import { coverCrop } from '../../../../lib/table-pov/cover-crop.ts'
import { createGpuCache } from '../../../../lib/table-pov/gpu-cache.ts'
import { paintWhenFontReady } from '../../../../lib/table-pov/paint-when-font-ready.ts'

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

export function woodTexture(color: string, repeat: number, planks = 0): CanvasTexture {
  const texture = canvasTexture(`wood:${color}:${repeat}:${planks}`, 512, 512, (context) => {
    const random = sequence(11)
    context.fillStyle = color
    context.fillRect(0, 0, 512, 512)
    context.strokeStyle = '#1c1008'
    for (let streak = 0; streak < 150; streak += 1) {
      const y = random() * 512
      context.globalAlpha = 0.08 + random() * 0.2
      context.lineWidth = 1 + random() * 3
      context.beginPath()
      context.moveTo(0, y)
      context.bezierCurveTo(170, y + random() * 16 - 8, 340, y + random() * 16 - 8, 512, y)
      context.stroke()
    }
    context.globalAlpha = 0.45
    context.lineWidth = 3
    for (let plank = 0; plank < planks; plank += 1) {
      const y = (plank * 512) / planks
      context.beginPath()
      context.moveTo(0, y)
      context.lineTo(512, y)
      context.moveTo((plank * 197) % 512, y)
      context.lineTo((plank * 197) % 512, y + 512 / planks)
      context.stroke()
    }
  })
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(repeat, repeat)
  return texture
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
    context.fillStyle = '#f4f2ea'
    context.fillRect(0, 0, 768, 448)
    context.font = '600 34px "DM Sans", sans-serif'
    const columns = [
      { title: 'To do', rows: 3 },
      { title: 'Doing', rows: 2 },
      { title: 'Done', rows: 3 },
    ]
    columns.forEach(({ title, rows }, column) => {
      context.fillStyle = '#3c5248'
      context.fillText(title, 40 + column * 256, 56)
      context.fillRect(40 + column * 256, 72, 180, 3)
      for (let row = 0; row < rows; row += 1) {
        for (let note = 0; note < ((row + column) % 2) + 1; note += 1) {
          const left = 36 + column * 256 + note * 104
          context.fillStyle = notes[(row * 2 + column + note) % notes.length] ?? '#f6d86b'
          context.fillRect(left, 100 + row * 110, 92, 88)
          context.fillStyle = 'rgba(0,0,0,0.35)'
          for (let line = 0; line < 3; line += 1)
            context.fillRect(left + 12, 122 + row * 110 + line * 18, 68 - line * 12, 5)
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

    const image = new Image()
    image.onload = () => {
      const crop = coverCrop(image.naturalWidth, image.naturalHeight, width, height)
      context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height)
      const texture = cache.peek(key)
      if (texture) texture.needsUpdate = true
      // the cache outlives the 3D view, so wake whichever canvas is on screen by then
      invalidate()
    }
    image.src = `${WALL_PICTURES_ROUTE}/${slot}`
  })
}

export function skyTexture(dark: boolean): CanvasTexture {
  return canvasTexture(`sky:${dark}`, 512, 384, (context) => {
    const gradient = context.createLinearGradient(0, 0, 0, 384)
    gradient.addColorStop(0, dark ? '#0d1630' : '#8fc6ea')
    gradient.addColorStop(1, dark ? '#2a3358' : '#e8f3f6')
    context.fillStyle = gradient
    context.fillRect(0, 0, 512, 384)
    for (let tower = 0; tower < 12; tower += 1) {
      const x = tower * 44
      const height = 90 + ((tower * 73) % 150)
      context.fillStyle = dark ? '#151b2e' : '#8aa0b4'
      context.fillRect(x, 384 - height, 40, height)
      for (let row = 0; row < height - 20; row += 22) {
        for (let column = 0; column < 2; column += 1) {
          if ((tower * 7 + row + column * 5) % 3 === 0) continue
          context.fillStyle = dark ? '#ffd98a' : '#dbe8f0'
          context.fillRect(x + 8 + column * 16, 384 - height + 12 + row, 8, 10)
        }
      }
    }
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
