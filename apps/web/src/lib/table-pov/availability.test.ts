import { describe, expect, it } from 'vitest'
import { en } from '../i18n/en.ts'
import { ptBR } from '../i18n/pt-br.ts'
import { MOTION_LEVEL } from '../motion/motion-level.ts'
import { MAX_SEATS_AROUND_TABLE_ON_DESKTOP } from '../seat-layout.ts'
import {
  POV_MIN_STAGE_HEIGHT,
  POV_UNAVAILABLE,
  povAvailability,
  settledStageHeight,
} from './availability.ts'

const CAPABLE_INPUT = {
  webgl: true,
  softwareRendering: false,
  narrow: false,
  seatCount: 6,
  systemReducedMotion: false,
  motionChoice: null,
  renderingFailed: false,
  budgetTripped: false,
  stageHeight: 800,
}

const reasonFor = (input: Partial<Parameters<typeof povAvailability>[0]>) => {
  const availability = povAvailability({ ...CAPABLE_INPUT, ...input })
  return availability.available ? null : availability.reason
}

describe('povAvailability', () => {
  it('is available when nothing blocks it', () => {
    expect(povAvailability(CAPABLE_INPUT)).toEqual({ available: true })
  })

  it.each([
    [{ webgl: false }, POV_UNAVAILABLE.noWebgl],
    [{ softwareRendering: true }, POV_UNAVAILABLE.softwareRendering],
    [{ seatCount: MAX_SEATS_AROUND_TABLE_ON_DESKTOP + 1 }, POV_UNAVAILABLE.tooManySeats],
    [{ narrow: true }, POV_UNAVAILABLE.narrow],
    [{ systemReducedMotion: true }, POV_UNAVAILABLE.reducedMotion],
    [{ renderingFailed: true }, POV_UNAVAILABLE.renderingFailed],
    [{ budgetTripped: true }, POV_UNAVAILABLE.trippedBudget],
    [{ stageHeight: POV_MIN_STAGE_HEIGHT - 1 }, POV_UNAVAILABLE.stageTooShort],
  ])('is unavailable with %o', (input, reason) => {
    expect(reasonFor(input)).toBe(reason)
  })

  it('allows the seat limit and the minimum stage height exactly', () => {
    expect(reasonFor({ seatCount: MAX_SEATS_AROUND_TABLE_ON_DESKTOP })).toBeNull()
    expect(reasonFor({ stageHeight: POV_MIN_STAGE_HEIGHT })).toBeNull()
  })

  it('lets an explicit motion choice override the system reduced motion', () => {
    for (const motionChoice of Object.values(MOTION_LEVEL)) {
      expect(reasonFor({ systemReducedMotion: true, motionChoice })).toBeNull()
    }
  })

  it('reports a hard limit before the stage height', () => {
    expect(reasonFor({ webgl: false, stageHeight: 0 })).toBe(POV_UNAVAILABLE.noWebgl)
  })

  it('has a text for every reason in both languages', () => {
    for (const reason of Object.values(POV_UNAVAILABLE)) {
      expect(en.table3d.unavailable[reason]).toBeTruthy()
      expect(ptBR.table3d.unavailable[reason]).toBeTruthy()
    }
  })
})

describe('settledStageHeight', () => {
  it('follows the window while there is room to spare', () => {
    expect(settledStageHeight(700, 600)).toBe(600)
  })

  it('leaves at once when the stage gets too short', () => {
    expect(settledStageHeight(600, 470)).toBe(470)
  })

  it('waits for some spare room before coming back', () => {
    expect(settledStageHeight(470, 490)).toBe(470)
    expect(settledStageHeight(470, 510)).toBe(510)
  })
})
