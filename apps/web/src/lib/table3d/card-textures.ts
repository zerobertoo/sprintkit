import { COFFEE_CARD } from '@sprintkit/shared'

// Cards are laid out in the units of the DESIGN.md playing card (63 x 91, 8px radius, 8px inner frame
// on the back), then scaled up so the value stays sharp when the camera brings the card close.
export const CARD_UNITS = { width: 63, height: 91 } as const
const TEXTURE_SCALE = 4
export const CARD_TEXTURE_SIZE = {
  width: CARD_UNITS.width * TEXTURE_SCALE,
  height: CARD_UNITS.height * TEXTURE_SCALE,
} as const

const CARD_RADIUS = 8
const CARD_BORDER = 1
const VALUE_FONT_WEIGHT = 500
// Larger than the 24px DESIGN.md card value: the 3D card is seat-card size on screen (34px wide at the
// least), and at that width a 38 of 63 unit value stands 0.7 * 38 * 34 / 63 = 14px tall.
const VALUE_MAX_FONT_SIZE = 38
const VALUE_SIDE_PADDING = 4
const FONT_FAMILY = '"DM Mono", ui-monospace, monospace'
export const CARD_FACE_FONT = `${VALUE_FONT_WEIGHT} ${VALUE_MAX_FONT_SIZE}px ${FONT_FAMILY}`

const BACK_FRAME_INSET = 8
const BACK_FRAME_RADIUS = 4
const PATTERN_SPACING = 7
const PATTERN_LINE_WIDTH = 1
const MEDALLION_RADIUS = 16
const CLUB_SIZE = 12
const CLUB_STROKE = 1.4
const COFFEE_SIZE = 28
const COFFEE_STROKE = 1.5
// lucide draws its icons in a 24-unit box.
const ICON_BOX = 24
// Lucide's "club" and "coffee", as in the 2D card.
const CLUB_PATHS = [
  'M17.28 9.05a5.5 5.5 0 1 0-10.56 0A5.5 5.5 0 1 0 12 17.66a5.5 5.5 0 1 0 5.28-8.6Z',
  'M12 17.66V22',
]
const COFFEE_PATHS = [
  'M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1',
  'M10 2v2',
  'M14 2v2',
  'M6 2v2',
]

export interface CardPalette {
  surface: string
  foreground: string
  border: string
  back: string
  backInk: string
  // The back's diamond lines: the foreground at 18%, as `--card-pattern` mixes it.
  pattern: string
  // The ochre outline on an extreme card, darker in light so it shows against the felt.
  outline: string
}

const LIGHT_PALETTE: CardPalette = {
  surface: '#fffcf6',
  foreground: '#2a241c',
  border: '#e0d5c1',
  back: '#2f6f5e',
  backInk: '#fbfcf8',
  pattern: 'rgba(42, 36, 28, 0.18)',
  outline: '#573a04',
}

const DARK_PALETTE: CardPalette = {
  surface: '#2b231c',
  foreground: '#f4ecdf',
  border: '#46392d',
  // Light on purpose: the dark theme's card green all but disappears into the dark felt.
  back: '#8fc7a8',
  backInk: '#0d2016',
  pattern: 'rgba(13, 32, 22, 0.35)',
  outline: '#dcae55',
}

export function cardPaletteFor(dark: boolean): CardPalette {
  return dark ? DARK_PALETTE : LIGHT_PALETTE
}

export type CardPaintTarget = Pick<
  CanvasRenderingContext2D,
  | 'fillStyle'
  | 'strokeStyle'
  | 'font'
  | 'lineWidth'
  | 'lineCap'
  | 'lineJoin'
  | 'textAlign'
  | 'textBaseline'
  | 'save'
  | 'restore'
  | 'clip'
  | 'scale'
  | 'translate'
  | 'beginPath'
  | 'moveTo'
  | 'lineTo'
  | 'arc'
  | 'roundRect'
  | 'fill'
  | 'stroke'
  | 'fillText'
  | 'clearRect'
  | 'measureText'
>

type PathFactory = (data: string) => Path2D

const browserPath: PathFactory = (data) => new Path2D(data)

function beginCard(target: CardPaintTarget, fill: string) {
  target.clearRect(0, 0, CARD_TEXTURE_SIZE.width, CARD_TEXTURE_SIZE.height)
  target.save()
  target.scale(TEXTURE_SCALE, TEXTURE_SCALE)
  target.beginPath()
  target.roundRect(0, 0, CARD_UNITS.width, CARD_UNITS.height, CARD_RADIUS)
  target.fillStyle = fill
  target.fill()
}

function strokeIcon(
  target: CardPaintTarget,
  paths: readonly string[],
  { size, stroke, color }: { size: number; stroke: number; color: string },
  createPath: PathFactory,
) {
  target.save()
  target.translate((CARD_UNITS.width - size) / 2, (CARD_UNITS.height - size) / 2)
  target.scale(size / ICON_BOX, size / ICON_BOX)
  target.strokeStyle = color
  target.lineWidth = stroke
  target.lineCap = 'round'
  target.lineJoin = 'round'
  for (const path of paths) target.stroke(createPath(path))
  target.restore()
}

// Shrinks only values too wide for the card (long custom cards), so "5" and "13" share one size.
function valueFontSize(target: CardPaintTarget, value: string): number {
  target.font = `${VALUE_FONT_WEIGHT} ${VALUE_MAX_FONT_SIZE}px ${FONT_FAMILY}`
  const width = target.measureText(value).width
  const available = CARD_UNITS.width - 2 * VALUE_SIDE_PADDING
  return width <= available ? VALUE_MAX_FONT_SIZE : (VALUE_MAX_FONT_SIZE * available) / width
}

/** Paints the face of a card with its value on a 2D canvas context the size of `CARD_TEXTURE_SIZE`. */
export function paintCardFace(
  target: CardPaintTarget,
  value: string,
  dark: boolean,
  createPath: PathFactory = browserPath,
) {
  const palette = cardPaletteFor(dark)
  beginCard(target, palette.surface)
  target.strokeStyle = palette.border
  target.lineWidth = CARD_BORDER
  target.beginPath()
  target.roundRect(
    CARD_BORDER / 2,
    CARD_BORDER / 2,
    CARD_UNITS.width - CARD_BORDER,
    CARD_UNITS.height - CARD_BORDER,
    CARD_RADIUS,
  )
  target.stroke()

  if (value === COFFEE_CARD) {
    strokeIcon(
      target,
      COFFEE_PATHS,
      { size: COFFEE_SIZE, stroke: COFFEE_STROKE, color: palette.foreground },
      createPath,
    )
  } else {
    const fontSize = valueFontSize(target, value)
    target.font = `${VALUE_FONT_WEIGHT} ${fontSize}px ${FONT_FAMILY}`
    target.textAlign = 'center'
    target.textBaseline = 'alphabetic'
    target.fillStyle = palette.foreground
    // Centred on the glyphs' own ink, not on the em box, so digits sit in the middle of the card.
    const metrics = target.measureText(value)
    const inkMiddle = (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2
    target.fillText(value, CARD_UNITS.width / 2, CARD_UNITS.height / 2 + inkMiddle)
  }
  target.restore()
}

function strokeDiamondLines(
  target: CardPaintTarget,
  left: number,
  top: number,
  width: number,
  height: number,
) {
  const reach = width + height
  target.beginPath()
  for (let offset = -reach; offset <= reach; offset += PATTERN_SPACING) {
    // Rising and falling diagonals across the frame, so they cross into diamonds.
    target.moveTo(left + offset, top + height)
    target.lineTo(left + offset + height, top)
    target.moveTo(left + offset, top)
    target.lineTo(left + offset + height, top + height)
  }
  target.stroke()
}

/** Paints the back of a card: the card-back green, the diamond frame and the club medallion. */
export function paintCardBack(
  target: CardPaintTarget,
  dark: boolean,
  createPath: PathFactory = browserPath,
) {
  const palette = cardPaletteFor(dark)
  beginCard(target, palette.back)
  const frameWidth = CARD_UNITS.width - 2 * BACK_FRAME_INSET
  const frameHeight = CARD_UNITS.height - 2 * BACK_FRAME_INSET

  target.strokeStyle = palette.pattern
  target.lineWidth = PATTERN_LINE_WIDTH
  target.save()
  target.beginPath()
  target.roundRect(BACK_FRAME_INSET, BACK_FRAME_INSET, frameWidth, frameHeight, BACK_FRAME_RADIUS)
  target.clip()
  strokeDiamondLines(target, BACK_FRAME_INSET, BACK_FRAME_INSET, frameWidth, frameHeight)
  target.restore()
  target.beginPath()
  target.roundRect(BACK_FRAME_INSET, BACK_FRAME_INSET, frameWidth, frameHeight, BACK_FRAME_RADIUS)
  target.stroke()

  target.beginPath()
  target.arc(CARD_UNITS.width / 2, CARD_UNITS.height / 2, MEDALLION_RADIUS, 0, Math.PI * 2)
  target.fillStyle = palette.back
  target.fill()
  target.stroke()
  strokeIcon(
    target,
    CLUB_PATHS,
    { size: CLUB_SIZE, stroke: CLUB_STROKE, color: palette.backInk },
    createPath,
  )
  target.restore()
}

function cardCanvas(paint: (target: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = CARD_TEXTURE_SIZE.width
  canvas.height = CARD_TEXTURE_SIZE.height
  const context = canvas.getContext('2d')
  if (context) paint(context)
  return canvas
}

export function drawCardFace(value: string, dark: boolean): HTMLCanvasElement {
  return cardCanvas((context) => paintCardFace(context, value, dark))
}

export function drawCardBack(dark: boolean): HTMLCanvasElement {
  return cardCanvas((context) => paintCardBack(context, dark))
}
