import { describe, expect, it } from 'vitest'
import { en } from './i18n/en.ts'
import { ptBR } from './i18n/pt-br.ts'
import { moodHintOf } from './mood-hint.ts'
import { TABLE_MOOD } from './table-mood.ts'

describe('moodHintOf', () => {
  it('has an entry for every mood', () => {
    for (const mood of Object.values(TABLE_MOOD)) {
      expect(() => moodHintOf(mood, 1, en)).not.toThrow()
    }
  })

  it('says how many people are still to vote while waiting', () => {
    expect(moodHintOf(TABLE_MOOD.waiting, 2, en)).toContain('2')
  })

  it('invites people while alone and while gathering', () => {
    expect(moodHintOf(TABLE_MOOD.alone, 0, en)).toBe(en.room.mood.alone)
    expect(moodHintOf(TABLE_MOOD.gathering, 0, en)).toBe(en.room.mood.gathering)
  })

  it('has no hint once everyone voted, while voting or when revealed', () => {
    expect(moodHintOf(TABLE_MOOD.allVoted, 0, en)).toBeNull()
    expect(moodHintOf(TABLE_MOOD.voting, 3, en)).toBeNull()
    expect(moodHintOf(TABLE_MOOD.revealed, 0, en)).toBeNull()
  })

  it('words the gathering hint so it stays true once everybody has arrived', () => {
    expect(en.room.mood.gathering).toBe('Talk it through, then vote')
    expect(ptBR.room.mood.gathering).toBe('Conversem, depois votem')
  })
})
