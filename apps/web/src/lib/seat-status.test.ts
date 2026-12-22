import { describe, expect, it } from 'vitest'
import { SEAT_STATUS, seatStatusOf } from './seat-status.ts'

const person = { connected: true, groupId: 'dev', hasVoted: false }

describe('seatStatusOf', () => {
  it('says whether someone in the turn has voted', () => {
    expect(seatStatusOf(person, true)).toBe(SEAT_STATUS.thinking)
    expect(seatStatusOf({ ...person, hasVoted: true }, true)).toBe(SEAT_STATUS.voted)
  })

  it('tells an observer from someone waiting for their group', () => {
    expect(seatStatusOf({ ...person, groupId: null }, false)).toBe(SEAT_STATUS.observer)
    expect(seatStatusOf(person, false)).toBe(SEAT_STATUS.notInTurn)
  })

  it('puts a dropped connection above everything else', () => {
    expect(seatStatusOf({ ...person, connected: false, hasVoted: true }, false)).toBe(
      SEAT_STATUS.disconnected,
    )
  })
})
