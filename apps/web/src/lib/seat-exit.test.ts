import { describe, expect, it } from 'vitest'
import { seatExitMotion } from './seat-exit.ts'

describe('seatExitMotion', () => {
  it('fades and shrinks a seat whose person left', () => {
    expect(seatExitMotion({ stillSeated: false, level: 'full' })).toEqual({
      opacity: 0,
      scale: 0.6,
      duration: 0.2,
    })
  })

  it('only fades in calm mode', () => {
    expect(seatExitMotion({ stillSeated: false, level: 'calm' })).toMatchObject({ scale: 1 })
  })

  it('leaves at once when the person only moved to another side of the table', () => {
    expect(seatExitMotion({ stillSeated: true, level: 'full' })).toEqual({
      opacity: 0,
      scale: 1,
      duration: 0,
    })
  })
})
