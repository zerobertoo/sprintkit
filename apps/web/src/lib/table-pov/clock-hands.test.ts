import { describe, expect, it } from 'vitest'
import {
  clockHandAngles,
  digitalDateOf,
  digitalTimeOf,
  millisecondsToNextMinute,
} from './clock-hands.ts'

const at = (hours: number, minutes: number, seconds = 0) =>
  new Date(2026, 0, 1, hours, minutes, seconds)

describe('clockHandAngles', () => {
  it('points both hands up at twelve', () => {
    expect(clockHandAngles(at(0, 0))).toEqual({ hour: 0, minute: 0 })
    expect(clockHandAngles(at(12, 0))).toEqual({ hour: 0, minute: 0 })
  })

  it('turns clockwise, the hour hand moving on with the minutes', () => {
    const { hour, minute } = clockHandAngles(at(15, 30))
    expect(hour).toBeCloseTo((3.5 / 12) * 2 * Math.PI)
    expect(minute).toBeCloseTo(Math.PI)
  })
})

describe('millisecondsToNextMinute', () => {
  it('waits out the rest of the current minute', () => {
    expect(millisecondsToNextMinute(at(9, 0, 45))).toBe(15_000)
    expect(millisecondsToNextMinute(at(9, 0))).toBe(60_000)
  })
})

describe('digitalTimeOf', () => {
  it('pads both halves on a 24 hour clock', () => {
    expect(digitalTimeOf(at(9, 5))).toBe('09:05')
    expect(digitalTimeOf(at(23, 40))).toBe('23:40')
  })
})

describe('digitalDateOf', () => {
  it('writes weekday, day and month in the language of the page', () => {
    expect(digitalDateOf(at(9, 0), 'en')).toBe('THU 01 JAN')
    expect(digitalDateOf(at(9, 0), 'pt-BR')).toBe('QUI 01 JAN')
  })
})
