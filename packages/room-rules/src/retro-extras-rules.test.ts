import type { RetroColumnDef } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { ABSENT_PARTICIPANT_TTL_MS } from './constants.ts'
import {
  addRetroCard,
  createRetroRoom,
  deleteRetroCard,
  removeRetroColumn,
  resolveRetroThrow,
  setRetroSticker,
  setRetroThrowsEnabled,
} from './retro-rules.ts'
import { addParticipant, buildRoom, expectOk, walkToRetroStage } from './room-fixtures.ts'
import { disconnectParticipant, pruneAbsentParticipants, removeParticipant } from './room-rules.ts'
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
  const withBia = addParticipant(room, 'Bia', 'p2', 1100)
  return addParticipant(withBia, 'Caio', 'p3', 1200) as RetroRoom
}

function withCard(room: RetroRoom, column = 'good', cardId = 'c1'): RetroRoom {
  const result = expectOk(
    addRetroCard(room, 'p1', { cardId, column, text: 'a card', anonymous: true, now: 2000 }),
  )
  if (result.kind !== 'retro') throw new Error('expected a retro room')
  return result
}

function paste(room: RetroRoom, participantId: string, kind: 'agree' | 'love' | 'important') {
  const result = expectOk(setRetroSticker(room, participantId, { cardId: 'c1', kind, on: true }))
  if (result.kind !== 'retro') throw new Error('expected a retro room')
  return result
}

function retroView(room: RetroRoom, viewerId: string) {
  const view = toRoomView(room, viewerId, 5000)
  if (view.kind !== 'retro') throw new Error('expected a retro view')
  return view
}

describe('stickers', () => {
  it('pasting the same kind twice keeps one sticker and the same room object', () => {
    const once = paste(withCard(buildRetro()), 'p2', 'agree')
    const again = expectOk(setRetroSticker(once, 'p2', { cardId: 'c1', kind: 'agree', on: true }))
    expect(again).toBe(once)
    expect(retroView(once, 'p2').cards[0]?.stickers).toEqual([
      { kind: 'agree', count: 1, mine: true },
    ])
  })

  it('counts stickers per kind and marks only the viewer own', () => {
    let room = withCard(buildRetro())
    room = paste(room, 'p2', 'agree')
    room = paste(room, 'p3', 'agree')
    room = paste(room, 'p3', 'important')

    expect(retroView(room, 'p2').cards[0]?.stickers).toEqual([
      { kind: 'agree', count: 2, mine: true },
      { kind: 'important', count: 1, mine: false },
    ])
    expect(retroView(room, 'p3').cards[0]?.stickers).toEqual([
      { kind: 'agree', count: 2, mine: true },
      { kind: 'important', count: 1, mine: true },
    ])
  })

  it('removing a sticker only removes the caller own, and is a no-op when there is none', () => {
    let room = withCard(buildRetro())
    room = paste(room, 'p2', 'agree')
    room = paste(room, 'p3', 'agree')

    const removed = expectOk(
      setRetroSticker(room, 'p2', { cardId: 'c1', kind: 'agree', on: false }),
    )
    expect(retroView(removed as RetroRoom, 'p3').cards[0]?.stickers).toEqual([
      { kind: 'agree', count: 1, mine: true },
    ])

    const noop = expectOk(
      setRetroSticker(removed, 'p2', { cardId: 'c1', kind: 'agree', on: false }),
    )
    expect(noop).toBe(removed)
  })

  it('works in the discussing stage too', () => {
    const discussing = expectOk(walkToRetroStage(withCard(buildRetro()), 'p1', 'discussing'))
    const result = setRetroSticker(discussing, 'p2', { cardId: 'c1', kind: 'love', on: true })
    expect(result.ok).toBe(true)
  })

  it('refuses an unknown card, a non-participant and a poker room', () => {
    const room = withCard(buildRetro())
    expect(setRetroSticker(room, 'p2', { cardId: 'nope', kind: 'love', on: true })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(setRetroSticker(room, 'ghost', { cardId: 'c1', kind: 'love', on: true })).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    expect(setRetroSticker(buildRoom(), 'p1', { cardId: 'c1', kind: 'love', on: true })).toEqual({
      ok: false,
      error: 'WRONG_MODE',
    })
  })

  it('stickers go away with their card and with their column', () => {
    const room = paste(withCard(buildRetro()), 'p2', 'agree')
    const withoutCard = expectOk(deleteRetroCard(room, 'p1', 'c1')) as RetroRoom
    expect(withoutCard.cards).toEqual([])

    const withoutColumn = expectOk(removeRetroColumn(room, 'p1', 'good')) as RetroRoom
    expect(withoutColumn.cards).toEqual([])
  })

  it('a removed participant stickers cannot be removed by anyone and are not linkable', () => {
    const room = paste(withCard(buildRetro()), 'p2', 'agree')
    const afterRemoval = expectOk(removeParticipant(room, 'p1', 'p2')) as RetroRoom

    expect(afterRemoval.cards[0]?.stickers.map(({ authorId }) => authorId)).not.toContain('p2')
    expect(retroView(afterRemoval, 'p3').cards[0]?.stickers).toEqual([
      { kind: 'agree', count: 1, mine: false },
    ])
    const attempt = expectOk(
      setRetroSticker(afterRemoval, 'p3', { cardId: 'c1', kind: 'agree', on: false }),
    )
    expect(attempt).toBe(afterRemoval)
  })

  it('never puts an author id or a name in any viewer sticker view', () => {
    const room = paste(paste(withCard(buildRetro()), 'p2', 'agree'), 'p3', 'love')
    for (const viewerId of ['p1', 'p2', 'p3']) {
      const stickers = JSON.stringify(retroView(room, viewerId).cards.map((card) => card.stickers))
      expect(stickers).not.toContain('authorId')
      expect(stickers).not.toContain('Bia')
      expect(stickers).not.toContain('Caio')
      expect(stickers).not.toContain('p2')
      expect(stickers).not.toContain('p3')
    }
  })
})

describe('stickers and absent participants', () => {
  it('keeps someone who only pasted stickers, so their id and token stay valid and one per kind holds', () => {
    const pasted = paste(withCard(buildRetro()), 'p2', 'agree')
    const gone = disconnectParticipant(pasted, 'p2', 2000) as RetroRoom

    const pruned = pruneAbsentParticipants(gone, 2000 + ABSENT_PARTICIPANT_TTL_MS + 1) as RetroRoom
    expect(pruned.participants.p2).toBeDefined()

    const again = expectOk(setRetroSticker(pruned, 'p2', { cardId: 'c1', kind: 'agree', on: true }))
    expect(again).toBe(pruned)
  })

  it('still prunes someone who contributed nothing', () => {
    const gone = disconnectParticipant(buildRetro(), 'p3', 2000) as RetroRoom
    const pruned = pruneAbsentParticipants(gone, 2000 + ABSENT_PARTICIPANT_TTL_MS + 1) as RetroRoom
    expect(pruned.participants.p3).toBeUndefined()
  })
})

describe('setRetroThrowsEnabled', () => {
  it('is the facilitator only and defaults to enabled', () => {
    const room = buildRetro()
    expect(retroView(room, 'p1').throwsEnabled).toBe(true)
    expect(setRetroThrowsEnabled(room, 'p2', false)).toEqual({ ok: false, error: 'FORBIDDEN' })

    const off = expectOk(setRetroThrowsEnabled(room, 'p1', false)) as RetroRoom
    expect(retroView(off, 'p2').throwsEnabled).toBe(false)
    expect(expectOk(setRetroThrowsEnabled(off, 'p1', false))).toBe(off)
  })

  it('works in the discussing stage and refuses a poker room', () => {
    const discussing = expectOk(walkToRetroStage(buildRetro(), 'p1', 'discussing'))
    expect(setRetroThrowsEnabled(discussing, 'p1', false).ok).toBe(true)
    expect(setRetroThrowsEnabled(buildRoom(), 'p1', false)).toEqual({
      ok: false,
      error: 'WRONG_MODE',
    })
  })
})

describe('resolveRetroThrow', () => {
  it('is anonymous unless the thrower asks to be named, and uses the current name', () => {
    const room = buildRetro()
    expect(expectOk(resolveRetroThrow(room, 'p2', false))).toEqual({ authorName: null })
    expect(expectOk(resolveRetroThrow(room, 'p2', true))).toEqual({ authorName: 'Bia' })
  })

  it('is refused when throws are off, for a non-participant and for a poker room', () => {
    const off = expectOk(setRetroThrowsEnabled(buildRetro(), 'p1', false))
    expect(resolveRetroThrow(off, 'p2', false)).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(resolveRetroThrow(buildRetro(), 'ghost', false)).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    expect(resolveRetroThrow(buildRoom(), 'p1', false)).toEqual({ ok: false, error: 'WRONG_MODE' })
  })

  it('works in both stages', () => {
    const discussing = expectOk(walkToRetroStage(buildRetro(), 'p1', 'discussing'))
    expect(resolveRetroThrow(discussing, 'p2', false).ok).toBe(true)
  })
})
