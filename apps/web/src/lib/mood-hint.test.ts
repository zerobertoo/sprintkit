import { describe, expect, it } from 'vitest'
import { en } from './i18n/en.ts'
import { ptBR } from './i18n/pt-br.ts'
import { moodHintOf, tableHintOf } from './mood-hint.ts'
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

const DEV = { id: 'g-dev', name: 'Dev' }
const QA = { id: 'g-qa', name: 'QA' }

function groupedRoom(
  activeGroupId: string | null,
  viewerGroupId: string | null,
  facilitatorId = 'other',
) {
  const member = (id: string, groupId: string | null) => ({
    id,
    name: id,
    connected: true,
    joinedAt: 1,
    avatarSeed: id,
    hasVoted: false,
    signal: null,
    groupId,
  })
  return {
    viewerId: 'me',
    facilitatorId,
    participants: [member('me', viewerGroupId), member('other', DEV.id)],
    groups: [DEV, QA],
    groupResults: [],
    activeGroupId,
  }
}

describe('tableHintOf', () => {
  it('is exactly the mood hint when the room has no groups', () => {
    const view = { ...groupedRoom(null, null), groups: [] }
    expect(tableHintOf(view, TABLE_MOOD.waiting, en)).toBe(moodHintOf(TABLE_MOOD.waiting, 2, en))
    expect(tableHintOf(view, TABLE_MOOD.voting, en)).toBeNull()
  })

  it('names the group in turn for its members and the wait for everybody else', () => {
    expect(tableHintOf(groupedRoom(DEV.id, DEV.id), TABLE_MOOD.voting, en)).toBe(
      en.groups.turnOf('Dev'),
    )
    expect(tableHintOf(groupedRoom(DEV.id, QA.id), TABLE_MOOD.voting, en)).toBe(
      en.groups.waitingFor('Dev'),
    )
  })

  it('tells a member to wait while no group is called, and an observer to pick a group', () => {
    for (const groupId of [QA.id, null]) {
      expect(tableHintOf(groupedRoom(null, groupId), TABLE_MOOD.gathering, en)).toBe(
        en.groups.waitingForCall,
      )
    }
    expect(tableHintOf(groupedRoom(DEV.id, null), TABLE_MOOD.voting, en)).toBe(
      en.groups.observerOf('Dev'),
    )
    expect(en.groups.observerOf('Dev')).toBe("Dev's turn · pick a group to vote")
    expect(ptBR.groups.observerOf('Dev')).toBe('Vez do grupo Dev · escolha um grupo para votar')
  })

  it('tells the facilitator to call a group, and never to pick one', () => {
    expect(tableHintOf(groupedRoom(null, null, 'me'), TABLE_MOOD.gathering, en)).toBe(
      en.groups.callAGroup,
    )
    expect(tableHintOf(groupedRoom(DEV.id, null, 'me'), TABLE_MOOD.voting, en)).toBe(
      en.groups.turnOf('Dev'),
    )
  })

  it('leaves the revealed round to the verdict', () => {
    expect(tableHintOf(groupedRoom(DEV.id, DEV.id), TABLE_MOOD.revealed, en)).toBeNull()
  })
})
