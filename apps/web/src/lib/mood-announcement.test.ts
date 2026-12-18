import { describe, expect, it } from 'vitest'
import { nextMoodAnnouncement } from './mood-announcement.ts'
import { TABLE_MOOD } from './table-mood.ts'

describe('nextMoodAnnouncement', () => {
  const waiting = { mood: TABLE_MOOD.waiting, text: '2 missing', turnKey: null }

  it('keeps the text while the mood stays the same, so each vote is not read out', () => {
    expect(nextMoodAnnouncement(waiting, TABLE_MOOD.waiting, '1 missing')).toBe(waiting)
  })

  it('announces the new hint when the mood changes', () => {
    expect(
      nextMoodAnnouncement(waiting, TABLE_MOOD.gathering, 'Talk it through, then vote'),
    ).toEqual({
      mood: TABLE_MOOD.gathering,
      text: 'Talk it through, then vote',
      turnKey: null,
    })
  })

  it('announces again when the group in turn changes while the mood stays the same', () => {
    const voting = { mood: TABLE_MOOD.voting, text: '', turnKey: null }
    expect(nextMoodAnnouncement(voting, TABLE_MOOD.voting, "Dev's turn", 'g-dev')).toEqual({
      mood: TABLE_MOOD.voting,
      text: "Dev's turn",
      turnKey: 'g-dev',
    })
    const inTurn = { mood: TABLE_MOOD.voting, text: "Dev's turn", turnKey: 'g-dev' }
    expect(nextMoodAnnouncement(inTurn, TABLE_MOOD.voting, "Dev's turn", 'g-dev')).toBe(inTurn)
  })

  it('announces a direct switch from one group to another', () => {
    const dev = { mood: TABLE_MOOD.voting, text: "Dev's turn", turnKey: 'g-dev' }
    expect(nextMoodAnnouncement(dev, TABLE_MOOD.voting, "QA's turn", 'g-qa')).toEqual({
      mood: TABLE_MOOD.voting,
      text: "QA's turn",
      turnKey: 'g-qa',
    })
  })

  it('clears the announcement when the new mood has no hint', () => {
    expect(nextMoodAnnouncement(waiting, TABLE_MOOD.allVoted, null)).toEqual({
      mood: TABLE_MOOD.allVoted,
      text: '',
      turnKey: null,
    })
  })
})
