import type { CardNote, RetroColumnDef } from '@sprintkit/shared'
import { PHASE } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { setCardNote } from './interaction-rules.ts'
import { createRetroRoom } from './retro-rules.ts'
import { addParticipant, buildRoom, expectOk, NO_REVEAL_HOLD } from './room-fixtures.ts'
import { castVote, resetRound, revealRound, transferFacilitator } from './room-rules.ts'
import { toRoomView } from './room-view.ts'
import type { PokerRoom } from './types.ts'

const NOTE: CardNote = { label: 'PROJ-12', url: 'https://example.com/PROJ-12' }

function buildTable(): PokerRoom {
  return addParticipant(addParticipant(buildRoom(), 'Bia', 'p2', 1100), 'Caio', 'p3', 1200)
}

function pokerView(room: PokerRoom, viewerId: string) {
  const view = toRoomView(room, viewerId, 5000)
  if (view.kind !== 'poker') throw new Error('expected a poker view')
  return view
}

describe('setCardNote', () => {
  it('starts without a note', () => {
    expect(buildTable().cardNote).toBeNull()
  })

  it('lets the facilitator set and clear it, and refuses everyone else', () => {
    const room = buildTable()
    expect(setCardNote(room, 'p2', NOTE)).toEqual({ ok: false, error: 'FORBIDDEN' })
    const set = expectOk(setCardNote(room, 'p1', NOTE)) as PokerRoom
    expect(set.cardNote).toEqual(NOTE)
    const cleared = expectOk(setCardNote(set, 'p1', null)) as PokerRoom
    expect(cleared.cardNote).toBeNull()
  })

  it('returns the same room when nothing changes', () => {
    const room = expectOk(setCardNote(buildTable(), 'p1', NOTE))
    expect(expectOk(setCardNote(room, 'p1', { ...NOTE }))).toBe(room)
    const empty = buildTable()
    expect(expectOk(setCardNote(empty, 'p1', null))).toBe(empty)
  })

  it('refuses retro rooms', () => {
    const columns: RetroColumnDef[] = [{ id: 'good', title: 'Went well', tone: 'positive' }]
    const retro = createRetroRoom({
      roomId: 'retro-1',
      facilitatorName: 'Ana',
      facilitatorId: 'p1',
      facilitatorToken: 't1',
      columns,
      now: 1000,
    })
    expect(setCardNote(retro, 'p1', NOTE)).toEqual({ ok: false, error: 'WRONG_MODE' })
  })

  it('survives a reset and a change of facilitator, and the new facilitator can edit it', () => {
    let room = expectOk(setCardNote(buildTable(), 'p1', NOTE))
    room = expectOk(castVote(room, 'p2', '5'))
    room = expectOk(revealRound(room, 'p1', NO_REVEAL_HOLD))
    room = expectOk(resetRound(room, 'p1'))
    expect((room as PokerRoom).cardNote).toEqual(NOTE)

    room = expectOk(transferFacilitator(room, 'p1', 'p2'))
    expect((room as PokerRoom).cardNote).toEqual(NOTE)
    const edited = expectOk(setCardNote(room, 'p2', { label: '', url: 'https://example.com/b' }))
    expect((edited as PokerRoom).cardNote?.url).toBe('https://example.com/b')
  })
})

describe('card note in the view', () => {
  it('reaches every viewer in both phases', () => {
    const room = expectOk(setCardNote(buildTable(), 'p1', NOTE)) as PokerRoom
    expect(pokerView(room, 'p3').cardNote).toEqual(NOTE)

    const voted = expectOk(castVote(room, 'p2', '5'))
    const revealed = expectOk(revealRound(voted, 'p1', NO_REVEAL_HOLD)) as PokerRoom
    const view = pokerView(revealed, 'p3')
    expect(view.phase).toBe(PHASE.revealed)
    expect(view.cardNote).toEqual(NOTE)
  })

  it('is null when nobody published one', () => {
    expect(pokerView(buildTable(), 'p2').cardNote).toBeNull()
  })
})
