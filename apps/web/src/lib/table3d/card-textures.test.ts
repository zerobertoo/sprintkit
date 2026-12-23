import { COFFEE_CARD } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  CARD_FACE_FONT,
  CARD_TEXTURE_SIZE,
  CARD_UNITS,
  type CardPaintTarget,
  cardPaletteFor,
  paintCardBack,
  paintCardFace,
} from './card-textures.ts'

interface PaintOperation {
  name: string
  args: unknown[]
  fillStyle: string
  strokeStyle: string
  font: string
  clipped: boolean
}

// The vitest run has no DOM and no canvas, so a recording context stands in for one: it keeps every
// call with the style in force, and measures text as DM Mono does (0.6em advance, 0.7em digits).
function recordingTarget() {
  const operations: PaintOperation[] = []
  const state = {
    fillStyle: '',
    strokeStyle: '',
    font: '',
    lineWidth: 1,
    textAlign: 'start',
    textBaseline: 'alphabetic',
    clipped: false,
  }
  const saved: (typeof state)[] = []
  const fontPixels = () => Number(/(\d+(?:\.\d+)?)px/.exec(state.font)?.[1] ?? 10)
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      operations.push({
        name,
        args,
        fillStyle: state.fillStyle,
        strokeStyle: state.strokeStyle,
        font: state.font,
        clipped: state.clipped,
      })
    }
  const target = {
    get fillStyle() {
      return state.fillStyle
    },
    set fillStyle(value: string) {
      state.fillStyle = value
    },
    get strokeStyle() {
      return state.strokeStyle
    },
    set strokeStyle(value: string) {
      state.strokeStyle = value
    },
    get font() {
      return state.font
    },
    set font(value: string) {
      state.font = value
    },
    get lineWidth() {
      return state.lineWidth
    },
    set lineWidth(value: number) {
      state.lineWidth = value
    },
    get textAlign() {
      return state.textAlign as CanvasTextAlign
    },
    set textAlign(value: CanvasTextAlign) {
      state.textAlign = value
    },
    get textBaseline() {
      return state.textBaseline as CanvasTextBaseline
    },
    set textBaseline(value: CanvasTextBaseline) {
      state.textBaseline = value
    },
    lineCap: 'butt' as CanvasLineCap,
    lineJoin: 'miter' as CanvasLineJoin,
    save: () => {
      saved.push({ ...state })
    },
    restore: () => {
      Object.assign(state, saved.pop())
    },
    clip: () => {
      state.clipped = true
      record('clip')()
    },
    scale: record('scale'),
    translate: record('translate'),
    beginPath: record('beginPath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    arc: record('arc'),
    roundRect: record('roundRect'),
    fill: record('fill'),
    stroke: record('stroke'),
    fillText: record('fillText'),
    clearRect: record('clearRect'),
    measureText: (text: string) =>
      ({
        width: text.length * 0.6 * fontPixels(),
        actualBoundingBoxAscent: 0.7 * fontPixels(),
        actualBoundingBoxDescent: 0,
      }) as TextMetrics,
  } satisfies CardPaintTarget
  return { target, operations }
}

const createPath = (data: string) => ({ data }) as unknown as Path2D

function paintFace(value: string, dark: boolean) {
  const { target, operations } = recordingTarget()
  paintCardFace(target, value, dark, createPath)
  return operations
}

function paintBack(dark: boolean) {
  const { target, operations } = recordingTarget()
  paintCardBack(target, dark, createPath)
  return operations
}

describe('card texture size', () => {
  it('has the proportions of the DESIGN.md playing card at a sharp scale', () => {
    expect(CARD_UNITS).toEqual({ width: 63, height: 91 })
    expect(CARD_TEXTURE_SIZE.width / CARD_UNITS.width).toBe(
      CARD_TEXTURE_SIZE.height / CARD_UNITS.height,
    )
    expect(CARD_TEXTURE_SIZE.width).toBeGreaterThanOrEqual(4 * CARD_UNITS.width)
    expect(Number.isInteger(CARD_TEXTURE_SIZE.width)).toBe(true)
  })
})

describe('cardPaletteFor', () => {
  it('uses the playing card tokens of each theme, with a lighter back on the dark felt', () => {
    expect(cardPaletteFor(false)).toMatchObject({
      surface: '#fffcf6',
      foreground: '#2a241c',
      border: '#e0d5c1',
      back: '#2f6f5e',
      backInk: '#fbfcf8',
      outline: '#573a04',
    })
    expect(cardPaletteFor(true)).toMatchObject({
      surface: '#2b231c',
      foreground: '#f4ecdf',
      border: '#46392d',
      back: '#8fc7a8',
      backInk: '#0d2016',
      outline: '#dcae55',
    })
  })
})

describe('paintCardFace', () => {
  it('fills the paper card and writes the value in DM Mono at its centre', () => {
    for (const dark of [false, true]) {
      const palette = cardPaletteFor(dark)
      const operations = paintFace('13', dark)
      const paper = operations.find(({ name }) => name === 'fill')
      expect(paper?.fillStyle).toBe(palette.surface)
      const text = operations.filter(({ name }) => name === 'fillText')
      expect(text).toHaveLength(1)
      const [value, x, y] = text[0]?.args ?? []
      expect(value).toBe('13')
      expect(text[0]?.fillStyle).toBe(palette.foreground)
      expect(text[0]?.font).toContain('"DM Mono"')
      expect(text[0]?.font).toContain('500 ')
      expect(x).toBeCloseTo(CARD_UNITS.width / 2)
      // A 0.7em tall glyph on the baseline: its middle sits on the middle of the card.
      const fontPixels = Number(/(\d+(?:\.\d+)?)px/.exec(text[0]?.font ?? '')?.[1])
      expect((y as number) - (0.7 * fontPixels) / 2).toBeCloseTo(CARD_UNITS.height / 2)
    }
  })

  it('draws in card units, scaled up to the texture', () => {
    const scale = paintFace('5', false).find(({ name }) => name === 'scale')
    expect(scale?.args).toEqual([
      CARD_TEXTURE_SIZE.width / CARD_UNITS.width,
      CARD_TEXTURE_SIZE.height / CARD_UNITS.height,
    ])
  })

  it('writes short values large and shrinks long ones to fit inside the card', () => {
    const sizeOf = (value: string) => {
      const text = paintFace(value, false).find(({ name }) => name === 'fillText')
      return Number(/(\d+(?:\.\d+)?)px/.exec(text?.font ?? '')?.[1])
    }
    expect(sizeOf('5')).toBe(sizeOf('13'))
    expect(sizeOf('100')).toBeLessThanOrEqual(sizeOf('13'))
    const longest = '12345678'
    expect(longest.length * 0.6 * sizeOf(longest)).toBeLessThanOrEqual(CARD_UNITS.width - 8)
    // Wide enough to read on a small card: at least the 24px DESIGN.md card value.
    expect(sizeOf('XL')).toBeGreaterThanOrEqual(24)
  })

  it('draws the coffee break as the cup icon, not as text', () => {
    const operations = paintFace(COFFEE_CARD, false)
    expect(operations.some(({ name }) => name === 'fillText')).toBe(false)
    const strokes = operations.filter(({ name }) => name === 'stroke' && operations.length > 0)
    expect(
      strokes.some(({ args }) => (args[0] as { data?: string })?.data?.startsWith('M16 8')),
    ).toBe(true)
  })

  it('exposes the font it draws with, so the caller can wait for it to load', () => {
    expect(CARD_FACE_FONT).toContain('"DM Mono"')
    expect(CARD_FACE_FONT).toContain('500 ')
  })
})

describe('paintCardBack', () => {
  it('fills the card with the card-back green and writes no value', () => {
    for (const dark of [false, true]) {
      const operations = paintBack(dark)
      expect(operations.find(({ name }) => name === 'fill')?.fillStyle).toBe(
        cardPaletteFor(dark).back,
      )
      expect(operations.some(({ name }) => name === 'fillText')).toBe(false)
    }
  })

  it('draws the diamond lines inside an inner frame 8 units in from the edge', () => {
    const operations = paintBack(false)
    const frame = operations.find(
      ({ name, args }) => name === 'roundRect' && args[0] === 8 && args[1] === 8,
    )
    expect(frame?.args.slice(2, 4)).toEqual([CARD_UNITS.width - 16, CARD_UNITS.height - 16])
    const clippedLines = operations.filter(({ name, clipped }) => name === 'lineTo' && clipped)
    // Two families of diagonals, 7 units apart, cross the 47 x 75 frame.
    expect(clippedLines.length).toBeGreaterThan(20)
  })

  it('puts a medallion with the club at the centre', () => {
    const operations = paintBack(false)
    const medallion = operations.find(({ name }) => name === 'arc')
    expect(medallion?.args.slice(0, 3)).toEqual([CARD_UNITS.width / 2, CARD_UNITS.height / 2, 16])
    const club = operations.find(
      ({ name, args }) =>
        name === 'stroke' && (args[0] as { data?: string })?.data?.startsWith('M17.28'),
    )
    expect(club?.strokeStyle).toBe(cardPaletteFor(false).backInk)
  })

  it('looks different from a face', () => {
    expect(paintBack(false).map(({ name }) => name)).not.toEqual(
      paintFace('5', false).map(({ name }) => name),
    )
  })
})
