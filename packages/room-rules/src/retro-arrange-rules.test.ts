import { CANVAS_CARD_WIDTH, MAX_CANVAS_HEIGHT, type RetroColumnDef } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  addRetroCard,
  createRetroRoom,
  moveRetroCard,
  moveRetroColumn,
  removeRetroColumn,
  setRetroArrangeMode,
} from './retro-rules.ts'
import { addParticipant, expectOk, walkToRetroStage } from './room-fixtures.ts'
import { toRoomView } from './room-view.ts'
import type { RetroRoom } from './types.ts'

const COLUMNS: RetroColumnDef[] = [
  { id: 'good', title: 'Went well', tone: 'positive' },
  { id: 'improve', title: 'Could improve', tone: 'negative' },
  { id: 'ideas', title: 'Ideas', tone: 'neutral' },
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
  const retro = room as RetroRoom
  if (retro.kind !== 'retro') throw new Error('expected a retro room')
  return retro
}

function withCard(room: RetroRoom, cardId: string, column: string, authorId = 'p2'): RetroRoom {
  return asRetro(
    expectOk(
      addRetroCard(room, authorId, {
        cardId,
        column,
        text: `card ${cardId}`,
        anonymous: true,
        now: 2000,
      }),
    ),
  )
}

function viewOf(room: RetroRoom, viewerId = 'p3') {
  const view = toRoomView(room, viewerId, 5000)
  if (view.kind !== 'retro') throw new Error('expected a retro view')
  return view
}

function cardPosition(room: RetroRoom, cardId: string) {
  const card = viewOf(room).cards.find(({ id }) => id === cardId)
  if (!card) throw new Error('card not found')
  return { x: card.x, y: card.y }
}

describe('a new card', () => {
  it('appears inside its own lane, without covering the others', () => {
    const first = withCard(buildRetro(), 'c1', 'improve')
    const second = withCard(first, 'c2', 'improve')
    const one = cardPosition(second, 'c1')
    const two = cardPosition(second, 'c2')
    expect(one.x).toBeGreaterThanOrEqual(1)
    expect(one.x + CANVAS_CARD_WIDTH).toBeLessThanOrEqual(2)
    expect(two.x > one.x || two.y > one.y).toBe(true)
  })

  it('is placed the same way whoever wrote it', () => {
    const byBia = cardPosition(withCard(buildRetro(), 'c1', 'good', 'p2'), 'c1')
    const byCaio = cardPosition(withCard(buildRetro(), 'c1', 'good', 'p3'), 'c1')
    expect(byBia).toEqual(byCaio)
  })
})

describe('moveRetroCard', () => {
  it('lets the facilitator drag a card anywhere inside the canvas', () => {
    const room = withCard(buildRetro(), 'c1', 'good')
    const moved = asRetro(expectOk(moveRetroCard(room, 'p1', { cardId: 'c1', x: 1.5, y: 2 })))
    expect(cardPosition(moved, 'c1')).toEqual({ x: 1.5, y: 2 })
  })

  it('keeps the card inside the canvas when the drop is outside', () => {
    const room = withCard(buildRetro(), 'c1', 'good')
    const moved = asRetro(expectOk(moveRetroCard(room, 'p1', { cardId: 'c1', x: 99, y: 99 })))
    const position = cardPosition(moved, 'c1')
    expect(position.x).toBeLessThanOrEqual(COLUMNS.length - CANVAS_CARD_WIDTH)
    expect(position.y).toBeLessThanOrEqual(MAX_CANVAS_HEIGHT)
  })

  it('works in the writing and in the discussing stage', () => {
    const writing = withCard(buildRetro(), 'c1', 'good')
    expectOk(moveRetroCard(writing, 'p1', { cardId: 'c1', x: 1, y: 1 }))
    const discussing = asRetro(expectOk(walkToRetroStage(writing, 'p1', 'discussing')))
    expectOk(moveRetroCard(discussing, 'p1', { cardId: 'c1', x: 1, y: 1 }))
  })

  it('refuses anyone else once the facilitator restricts arranging to themselves', () => {
    const room = asRetro(
      expectOk(
        setRetroArrangeMode(withCard(buildRetro(), 'c1', 'good', 'p2'), 'p1', 'facilitator'),
      ),
    )
    expect(moveRetroCard(room, 'p2', { cardId: 'c1', x: 1, y: 1 })).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })

  it('lets everyone arrange by default, whoever wrote the card', () => {
    const room = withCard(buildRetro(), 'c1', 'good', 'p2')
    expectOk(moveRetroCard(room, 'p3', { cardId: 'c1', x: 1, y: 1 }))
  })

  it('still refuses someone who is not in the room', () => {
    const room = withCard(buildRetro(), 'c1', 'good', 'p2')
    expect(moveRetroCard(room, 'stranger', { cardId: 'c1', x: 1, y: 1 })).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })

  it('rejects an unknown card and numbers that are not numbers', () => {
    const room = withCard(buildRetro(), 'c1', 'good')
    expect(moveRetroCard(room, 'p1', { cardId: 'nope', x: 1, y: 1 })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(moveRetroCard(room, 'p1', { cardId: 'c1', x: bad, y: 1 })).toEqual({
        ok: false,
        error: 'INVALID_PAYLOAD',
      })
    }
  })

  it('changes nothing but the position: text, author visibility and column stay', () => {
    const room = withCard(buildRetro(), 'c1', 'good')
    const moved = asRetro(expectOk(moveRetroCard(room, 'p1', { cardId: 'c1', x: 2, y: 3 })))
    const before = viewOf(room).cards[0]
    const after = viewOf(moved).cards[0]
    expect({ ...after, x: 0, y: 0 }).toEqual({ ...before, x: 0, y: 0 })
  })
})

describe('setRetroArrangeMode', () => {
  it('starts with everyone arranging', () => {
    expect(viewOf(buildRetro()).arrangeMode).toBe('everyone')
  })

  it('is the facilitator’s to change', () => {
    expect(setRetroArrangeMode(buildRetro(), 'p2', 'facilitator')).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    const changed = asRetro(expectOk(setRetroArrangeMode(buildRetro(), 'p1', 'facilitator')))
    expect(viewOf(changed).arrangeMode).toBe('facilitator')
  })

  it('refuses a mode that does not exist', () => {
    expect(setRetroArrangeMode(buildRetro(), 'p1', 'nobody' as never)).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })
})

describe('cards follow their column', () => {
  it('moves with the column when the facilitator reorders the columns', () => {
    const room = withCard(buildRetro(), 'c1', 'good')
    const before = cardPosition(room, 'c1')
    const reordered = asRetro(expectOk(moveRetroColumn(room, 'p1', 'good', 2)))
    const after = cardPosition(reordered, 'c1')
    expect(after.x).toBeCloseTo(before.x + 2)
    expect(after.y).toBe(before.y)
  })

  it('shifts left when a column on its left is removed', () => {
    const room = withCard(buildRetro(), 'c1', 'ideas')
    const before = cardPosition(room, 'c1')
    const removed = asRetro(expectOk(removeRetroColumn(room, 'p1', 'good')))
    expect(cardPosition(removed, 'c1').x).toBeCloseTo(before.x - 1)
  })
})
