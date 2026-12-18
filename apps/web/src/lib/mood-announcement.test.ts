import { describe, expect, it } from 'vitest'
import { nextMoodAnnouncement } from './mood-announcement.ts'
import { TABLE_MOOD } from './table-mood.ts'

describe('nextMoodAnnouncement', () => {
  const waiting = { mood: TABLE_MOOD.waiting, text: '2 missing' }

  it('keeps the text while the mood stays the same, so each vote is not read out', () => {
    expect(nextMoodAnnouncement(waiting, TABLE_MOOD.waiting, '1 missing')).toBe(waiting)
  })

  it('announces the new hint when the mood changes', () => {
    expect(
      nextMoodAnnouncement(waiting, TABLE_MOOD.gathering, 'Talk it through, then vote'),
    ).toEqual({
      mood: TABLE_MOOD.gathering,
      text: 'Talk it through, then vote',
    })
  })

  it('clears the announcement when the new mood has no hint', () => {
    expect(nextMoodAnnouncement(waiting, TABLE_MOOD.allVoted, null)).toEqual({
      mood: TABLE_MOOD.allVoted,
      text: '',
    })
  })
})
