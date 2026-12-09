import { CANVAS_CARD_HEIGHT, CANVAS_CARD_WIDTH, MAX_CANVAS_CARD_SIZE } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  addRetroCard,
  createRetroRoom,
  moveRetroCard,
  resizeRetroCard,
  setRetroArrangeMode,
} from './retro-rules.ts'
import { addParticipant, expectOk } from './room-fixtures.ts'
import { toRoomView } from './room-view.ts'
import type { RetroRoom } from './types.ts'

function asRetro(room: unknown): RetroRoom {
  const retro = room as RetroRoom
  if (retro.kind !== 'retro') throw new Error('expected a retro room')
  return retro
}

function buildRoomWithCard(): RetroRoom {
  const room = createRetroRoom({
    roomId: 'retro-1',
    facilitatorName: 'Ana',
    facilitatorId: 'p1',
    facilitatorToken: 't1',
    columns: [
      { id: 'good', title: 'Went well', tone: 'positive' },
      { id: 'improve', title: 'Could improve', tone: 'negative' },
    ],
    now: 1000,
  })
  const withPeople = addParticipant(addParticipant(room, 'Bia', 'p2', 1100), 'Caio', 'p3', 1200)
  return asRetro(
    expectOk(
      addRetroCard(asRetro(withPeople), 'p2', {
        cardId: 'c1',
        column: 'good',
        text: 'a note',
        anonymous: true,
        now: 2000,
      }),
    ),
  )
}

function sizeOf(room: RetroRoom, cardId: string) {
  const view = toRoomView(room, 'p3', 5000)
  if (view.kind !== 'retro') throw new Error('expected a retro view')
  const card = view.cards.find(({ id }) => id === cardId)
  if (!card) throw new Error('card not found')
  return { width: card.width, height: card.height }
}

describe('a new card', () => {
  it('starts with the default note size', () => {
    expect(sizeOf(buildRoomWithCard(), 'c1')).toEqual({
      width: CANVAS_CARD_WIDTH,
      height: CANVAS_CARD_HEIGHT,
    })
  })
})

describe('resizeRetroCard', () => {
  it('lets the facilitator resize a card', () => {
    const resized = asRetro(
      expectOk(
        resizeRetroCard(buildRoomWithCard(), 'p1', { cardId: 'c1', width: 0.4, height: 0.3 }),
      ),
    )
    expect(sizeOf(resized, 'c1')).toEqual({ width: 0.4, height: 0.3 })
  })

  it('clamps a size that is too big', () => {
    const resized = asRetro(
      expectOk(resizeRetroCard(buildRoomWithCard(), 'p1', { cardId: 'c1', width: 99, height: 99 })),
    )
    expect(sizeOf(resized, 'c1')).toEqual({
      width: MAX_CANVAS_CARD_SIZE,
      height: MAX_CANVAS_CARD_SIZE,
    })
  })

  it('refuses anyone else once the facilitator restricts arranging to themselves', () => {
    const restricted = asRetro(
      expectOk(setRetroArrangeMode(buildRoomWithCard(), 'p1', 'facilitator')),
    )
    expect(resizeRetroCard(restricted, 'p2', { cardId: 'c1', width: 0.4, height: 0.4 })).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })

  it('lets everyone resize by default, whoever wrote the card', () => {
    expectOk(resizeRetroCard(buildRoomWithCard(), 'p3', { cardId: 'c1', width: 0.4, height: 0.4 }))
  })

  it('rejects an unknown card and numbers that are not numbers', () => {
    const room = buildRoomWithCard()
    expect(resizeRetroCard(room, 'p1', { cardId: 'nope', width: 0.3, height: 0.3 })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(resizeRetroCard(room, 'p1', { cardId: 'c1', width: bad, height: 0.3 })).toEqual({
        ok: false,
        error: 'INVALID_PAYLOAD',
      })
    }
  })

  it('keeps position, text, group and the anonymous author untouched', () => {
    const room = buildRoomWithCard()
    const moved = asRetro(expectOk(moveRetroCard(room, 'p1', { cardId: 'c1', x: 1.2, y: 1.5 })))
    const resized = asRetro(
      expectOk(resizeRetroCard(moved, 'p1', { cardId: 'c1', width: 0.5, height: 0.5 })),
    )
    const before = moved.cards[0]
    const after = resized.cards[0]
    expect({ ...after, width: before?.width, height: before?.height }).toEqual(before)
  })
})
