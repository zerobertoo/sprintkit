import { MAX_RETRO_CARDS_PER_GROUP, MAX_RETRO_GROUPS, type RetroColumnDef } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  addRetroCard,
  createRetroRoom,
  deleteRetroCard,
  dissolveRetroGroup,
  moveRetroGroup,
  removeRetroColumn,
  renameRetroGroup,
  setRetroArrangeMode,
  setRetroGroupMembership,
} from './retro-rules.ts'
import { addParticipant, expectOk } from './room-fixtures.ts'
import { removeParticipant } from './room-rules.ts'
import { toRoomView } from './room-view.ts'
import type { RetroRoom } from './types.ts'

const COLUMNS: RetroColumnDef[] = [
  { id: 'good', title: 'Went well', tone: 'positive' },
  { id: 'improve', title: 'Could improve', tone: 'negative' },
]

function buildRetro(): RetroRoom {
  const room = createRetroRoom({
    roomId: 'retro-1',
    facilitatorName: 'Ana',
    facilitatorId: 'p1',
    facilitatorToken: 't1',
    columns: COLUMNS,
    now: 1000,
  })
  return addParticipant(addParticipant(room, 'Bia', 'p2', 1100), 'Caio', 'p3', 1200) as RetroRoom
}

function asRetro(room: unknown): RetroRoom {
  return room as RetroRoom
}

function withCards(room: RetroRoom, ids: string[], column = 'good', authorId = 'p2'): RetroRoom {
  return ids.reduce(
    (current, cardId) =>
      asRetro(
        expectOk(
          addRetroCard(current, authorId, {
            cardId,
            column,
            text: `card ${cardId}`,
            anonymous: true,
            now: 2000,
          }),
        ),
      ),
    room,
  )
}

function groupTwo(room: RetroRoom, groupId = 'g1'): RetroRoom {
  return asRetro(
    expectOk(
      setRetroGroupMembership(room, 'p1', {
        cardId: 'c1',
        target: { kind: 'card', cardId: 'c2', newGroupId: groupId },
      }),
    ),
  )
}

function cardOf(room: RetroRoom, cardId: string) {
  const card = room.cards.find(({ id }) => id === cardId)
  if (!card) throw new Error(`missing card ${cardId}`)
  return card
}

describe('creating and joining groups', () => {
  it('creates a group when a card is dropped on another card', () => {
    const room = groupTwo(withCards(buildRetro(), ['c1', 'c2']))
    expect(room.groups).toHaveLength(1)
    expect(room.groups[0]).toMatchObject({ id: 'g1', title: '' })
    expect(cardOf(room, 'c1').groupId).toBe('g1')
    expect(cardOf(room, 'c2').groupId).toBe('g1')
  })

  it('lays the members out inside the group instead of leaving them where they were dropped', () => {
    const room = groupTwo(withCards(buildRetro(), ['c1', 'c2']))
    const first = cardOf(room, 'c1')
    const second = cardOf(room, 'c2')
    expect(first.x === second.x && first.y === second.y).toBe(false)
  })

  it('joins the group of the card it is dropped on, without creating another', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2', 'c3']))
    const room = asRetro(
      expectOk(
        setRetroGroupMembership(grouped, 'p1', {
          cardId: 'c3',
          target: { kind: 'card', cardId: 'c2', newGroupId: 'g2' },
        }),
      ),
    )
    expect(room.groups).toHaveLength(1)
    expect(cardOf(room, 'c3').groupId).toBe('g1')
  })

  it('joins an existing group by id', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2', 'c3']))
    const room = asRetro(
      expectOk(
        setRetroGroupMembership(grouped, 'p1', {
          cardId: 'c3',
          target: { kind: 'group', groupId: 'g1' },
        }),
      ),
    )
    expect(cardOf(room, 'c3').groupId).toBe('g1')
  })

  it('moves a card between groups and dissolves the one left empty', () => {
    const base = withCards(buildRetro(), ['c1', 'c2', 'c3', 'c4'])
    const first = groupTwo(base, 'g1')
    const second = asRetro(
      expectOk(
        setRetroGroupMembership(first, 'p1', {
          cardId: 'c3',
          target: { kind: 'card', cardId: 'c4', newGroupId: 'g2' },
        }),
      ),
    )
    const room = asRetro(
      expectOk(
        setRetroGroupMembership(second, 'p1', {
          cardId: 'c3',
          target: { kind: 'group', groupId: 'g1' },
        }),
      ),
    )
    expect(cardOf(room, 'c3').groupId).toBe('g1')
    expect(room.groups.map(({ id }) => id)).toEqual(['g1'])
    expect(cardOf(room, 'c4').groupId).toBeNull()
  })

  it('refuses to group a card with itself, with a missing card or with a missing group', () => {
    const room = withCards(buildRetro(), ['c1', 'c2'])
    const attempt = (
      target: Parameters<typeof setRetroGroupMembership>[2]['target'],
      cardId = 'c1',
    ) => setRetroGroupMembership(room, 'p1', { cardId, target })
    expect(attempt({ kind: 'card', cardId: 'c1', newGroupId: 'g1' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(attempt({ kind: 'card', cardId: 'nope', newGroupId: 'g1' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(attempt({ kind: 'group', groupId: 'nope' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(attempt({ kind: 'group', groupId: 'g1' }, 'nope')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })
})

describe('leaving and dissolving', () => {
  it('a card dragged out leaves its group at the dropped position', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2', 'c3']))
    const room = asRetro(
      expectOk(
        setRetroGroupMembership(
          asRetro(
            expectOk(
              setRetroGroupMembership(grouped, 'p1', {
                cardId: 'c3',
                target: { kind: 'group', groupId: 'g1' },
              }),
            ),
          ),
          'p1',
          { cardId: 'c3', target: { kind: 'none', x: 1.1, y: 3 } },
        ),
      ),
    )
    expect(cardOf(room, 'c3')).toMatchObject({ groupId: null, x: 1.1, y: 3 })
    expect(room.groups).toHaveLength(1)
  })

  it('dissolves the group when the second to last card leaves', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2']))
    const room = asRetro(
      expectOk(
        setRetroGroupMembership(grouped, 'p1', {
          cardId: 'c1',
          target: { kind: 'none', x: 0.1, y: 5 },
        }),
      ),
    )
    expect(room.groups).toEqual([])
    expect(cardOf(room, 'c2').groupId).toBeNull()
  })

  it('dissolving releases the members next to where the group was', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2']))
    const room = asRetro(expectOk(dissolveRetroGroup(grouped, 'p1', 'g1')))
    expect(room.groups).toEqual([])
    expect(room.cards.every((card) => card.groupId === null)).toBe(true)
    expect(room.cards).toHaveLength(2)
  })
})

describe('title and position', () => {
  it('renames with trimmed text, accepts empty and refuses more than 40 characters', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2']))
    const renamed = asRetro(
      expectOk(renameRetroGroup(grouped, 'p1', { groupId: 'g1', title: '  Deploys  ' })),
    )
    expect(renamed.groups[0]?.title).toBe('Deploys')
    const cleared = asRetro(expectOk(renameRetroGroup(renamed, 'p1', { groupId: 'g1', title: '' })))
    expect(cleared.groups[0]?.title).toBe('')
    expect(renameRetroGroup(grouped, 'p1', { groupId: 'g1', title: 'x'.repeat(41) })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(renameRetroGroup(grouped, 'p1', { groupId: 'nope', title: 'a' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('moving a group carries its cards and keeps them inside the canvas', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2']))
    const before = cardOf(grouped, 'c1')
    const group = grouped.groups[0]
    if (!group) throw new Error('missing group')
    const room = asRetro(expectOk(moveRetroGroup(grouped, 'p1', { groupId: 'g1', x: 0.1, y: 2 })))
    const moved = room.groups[0]
    expect(moved).toMatchObject({ x: 0.1, y: 2 })
    expect(cardOf(room, 'c1').x - before.x).toBeCloseTo(0.1 - group.x)
    expect(cardOf(room, 'c1').y - before.y).toBeCloseTo(2 - group.y)
    const far = asRetro(expectOk(moveRetroGroup(grouped, 'p1', { groupId: 'g1', x: 99, y: 99 })))
    for (const id of ['c1', 'c2']) {
      expect(cardOf(far, id).x).toBeLessThanOrEqual(COLUMNS.length)
      expect(cardOf(far, id).y).toBeLessThanOrEqual(8)
    }
    expect(moveRetroGroup(grouped, 'p1', { groupId: 'g1', x: Number.NaN, y: 0 })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })
})

describe('who may group', () => {
  it('everyone by default, only the facilitator once arranging is restricted', () => {
    const open = withCards(buildRetro(), ['c1', 'c2'])
    expect(
      setRetroGroupMembership(open, 'p2', {
        cardId: 'c1',
        target: { kind: 'card', cardId: 'c2', newGroupId: 'g1' },
      }).ok,
    ).toBe(true)
    const room = asRetro(expectOk(setRetroArrangeMode(open, 'p1', 'facilitator')))
    expect(
      setRetroGroupMembership(room, 'p2', {
        cardId: 'c1',
        target: { kind: 'card', cardId: 'c2', newGroupId: 'g1' },
      }),
    ).toEqual({ ok: false, error: 'FORBIDDEN' })
    const grouped = groupTwo(room)
    for (const attempt of [
      renameRetroGroup(grouped, 'p2', { groupId: 'g1', title: 'a' }),
      moveRetroGroup(grouped, 'p2', { groupId: 'g1', x: 0, y: 0 }),
      dissolveRetroGroup(grouped, 'p2', 'g1'),
    ]) {
      expect(attempt).toEqual({ ok: false, error: 'FORBIDDEN' })
    }
  })

  it('works in both stages', () => {
    const room = withCards(buildRetro(), ['c1', 'c2'])
    const discussing = { ...room, stage: 'discussing' as const }
    expect(groupTwo(discussing).groups).toHaveLength(1)
  })
})

describe('limits', () => {
  it('refuses a group past the room limit', () => {
    const room = withCards(buildRetro(), ['c1', 'c2'])
    const crowded: RetroRoom = {
      ...room,
      groups: Array.from({ length: MAX_RETRO_GROUPS }, (_, index) => ({
        id: `full-${index}`,
        title: '',
        x: 0,
        y: 0,
      })),
    }
    expect(
      setRetroGroupMembership(crowded, 'p1', {
        cardId: 'c1',
        target: { kind: 'card', cardId: 'c2', newGroupId: 'one-more' },
      }),
    ).toEqual({ ok: false, error: 'ROOM_FULL' })
  })

  it('refuses a card past the per-group limit', () => {
    const room = withCards(buildRetro(), ['c1', 'c2', 'c3'])
    const grouped = groupTwo(room)
    const crowded: RetroRoom = {
      ...grouped,
      cards: [
        ...grouped.cards,
        ...Array.from({ length: MAX_RETRO_CARDS_PER_GROUP - 2 }, (_, index) => ({
          ...cardOf(grouped, 'c1'),
          id: `extra-${index}`,
        })),
      ],
    }
    expect(
      setRetroGroupMembership(crowded, 'p1', {
        cardId: 'c3',
        target: { kind: 'group', groupId: 'g1' },
      }),
    ).toEqual({ ok: false, error: 'ROOM_FULL' })
  })
})

describe('keeping groups consistent', () => {
  it('deleting a card dissolves a group left with one card', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2']))
    const room = asRetro(expectOk(deleteRetroCard(grouped, 'p1', 'c1')))
    expect(room.groups).toEqual([])
    expect(cardOf(room, 'c2').groupId).toBeNull()
  })

  it('removing a column drops the groups that lose their cards', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2'], 'improve'))
    const room = asRetro(expectOk(removeRetroColumn(grouped, 'p1', 'improve')))
    expect(room.groups).toEqual([])
  })

  it('removing a participant keeps groups of anonymous cards and dissolves the rest', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2']))
    const room = asRetro(expectOk(removeParticipant(grouped, 'p1', 'p2')))
    expect(room.groups).toHaveLength(1)
    const named = withCards(buildRetro(), ['c1'], 'good', 'p2')
    const namedCard = { ...cardOf(named, 'c1'), authorName: 'Bia' }
    const twoNamed: RetroRoom = { ...named, cards: [namedCard] }
    const withOther = withCards(twoNamed, ['c2'], 'good', 'p3')
    const joined = groupTwo(withOther)
    const afterRemoval = asRetro(expectOk(removeParticipant(joined, 'p1', 'p2')))
    expect(afterRemoval.groups).toEqual([])
    expect(cardOf(afterRemoval, 'c2').groupId).toBeNull()
  })
})

describe('what the client sees', () => {
  it('exposes groups and groupId but nothing about who grouped anything', () => {
    const grouped = groupTwo(withCards(buildRetro(), ['c1', 'c2']))
    const view = toRoomView(grouped, 'p3', 5000)
    if (view.kind !== 'retro') throw new Error('expected a retro view')
    expect(view.groups).toEqual([
      { id: 'g1', title: '', x: expect.any(Number), y: expect.any(Number) },
    ])
    expect(view.cards.every((card) => card.groupId === 'g1')).toBe(true)
    expect(JSON.stringify(view)).not.toContain('"authorId"')
  })
})
