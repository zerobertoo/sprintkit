import type { RetroColumnDef, ThrowKind } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  resolveReaction,
  resolveThrow,
  setParticipantSignal,
  setReactionsEnabled,
  setThrowsEnabled,
} from './interaction-rules.ts'
import { createRetroRoom } from './retro-rules.ts'
import { addParticipant, buildTable, expectOk } from './room-fixtures.ts'
import { castVote, disconnectParticipant, removeParticipant, resetRound } from './room-rules.ts'
import { toRoomView } from './room-view.ts'
import type { PokerRoom, Room } from './types.ts'

const COLUMNS: RetroColumnDef[] = [{ id: 'good', title: 'Went well', tone: 'positive' }]

function buildRetro(): Room {
  const room = createRetroRoom({
    roomId: 'retro-1',
    facilitatorName: 'Ana',
    facilitatorId: 'p1',
    facilitatorToken: 't1',
    columns: COLUMNS,
    now: 1000,
  })
  return addParticipant(room, 'Bia', 'p2', 1100)
}

function pokerView(room: PokerRoom, viewerId: string) {
  const view = toRoomView(room, viewerId, 5000)
  if (view.kind !== 'poker') throw new Error('expected a poker view')
  return view
}

describe('setParticipantSignal', () => {
  it('raises and lowers a signal on the participant', () => {
    const room = buildTable()
    const raised = expectOk(setParticipantSignal(room, 'p2', 'context')) as PokerRoom
    expect(raised.participants.p2?.signal).toBe('context')

    const lowered = expectOk(setParticipantSignal(raised, 'p2', null)) as PokerRoom
    expect(lowered.participants.p2?.signal).toBeNull()
  })

  it('replaces the previous signal: a person has one at a time', () => {
    const room = buildTable()
    const first = expectOk(setParticipantSignal(room, 'p2', 'hand'))
    const second = expectOk(setParticipantSignal(first, 'p2', 'time')) as PokerRoom
    expect(second.participants.p2?.signal).toBe('time')
  })

  it('returns the same room object when nothing changes', () => {
    const room = buildTable()
    expect(expectOk(setParticipantSignal(room, 'p2', null))).toBe(room)
    const raised = expectOk(setParticipantSignal(room, 'p2', 'hand'))
    expect(expectOk(setParticipantSignal(raised, 'p2', 'hand'))).toBe(raised)
  })

  it('refuses an unknown participant and a retro room', () => {
    expect(setParticipantSignal(buildTable(), 'ghost', 'hand')).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    expect(setParticipantSignal(buildRetro(), 'p2', 'hand')).toEqual({
      ok: false,
      error: 'WRONG_MODE',
    })
  })

  it('keeps the signal of someone who disconnects, so it is still true when they return', () => {
    const raised = expectOk(setParticipantSignal(buildTable(), 'p2', 'hand'))
    const away = disconnectParticipant(raised, 'p2', 3000)
    expect(away.participants.p2?.connected).toBe(false)
    expect(away.participants.p2?.signal).toBe('hand')
  })

  it('drops the signal together with a removed person', () => {
    const raised = expectOk(setParticipantSignal(buildTable(), 'p2', 'hand'))
    const afterRemoval = expectOk(removeParticipant(raised, 'p1', 'p2'))
    expect(afterRemoval.participants.p2).toBeUndefined()
  })
})

describe('resetRound', () => {
  it('clears every signal and keeps the reactions switch', () => {
    const base = expectOk(setReactionsEnabled(buildTable(), 'p1', false))
    const withSignals = expectOk(
      setParticipantSignal(expectOk(setParticipantSignal(base, 'p2', 'hand')), 'p3', 'time'),
    )
    const reset = expectOk(resetRound(withSignals, 'p1')) as PokerRoom

    expect(Object.values(reset.participants).map(({ signal }) => signal)).toEqual([
      null,
      null,
      null,
    ])
    expect(reset.reactionsEnabled).toBe(false)
  })
})

describe('setReactionsEnabled', () => {
  it('lets only the facilitator switch reactions', () => {
    const room = buildTable()
    expect(setReactionsEnabled(room, 'p2', false)).toEqual({ ok: false, error: 'FORBIDDEN' })
    const off = expectOk(setReactionsEnabled(room, 'p1', false)) as PokerRoom
    expect(off.reactionsEnabled).toBe(false)
  })

  it('returns the same room when the value does not change, and refuses retro rooms', () => {
    const room = buildTable()
    expect(expectOk(setReactionsEnabled(room, 'p1', true))).toBe(room)
    expect(setReactionsEnabled(buildRetro(), 'p1', false)).toEqual({
      ok: false,
      error: 'WRONG_MODE',
    })
  })
})

describe('resolveReaction', () => {
  it('lets a participant react while reactions are on', () => {
    expect(resolveReaction(buildTable(), 'p2')).toEqual({
      ok: true,
      value: { participantId: 'p2' },
    })
  })

  it('refuses when reactions are off, for a removed person and in a retro room', () => {
    const off = expectOk(setReactionsEnabled(buildTable(), 'p1', false))
    expect(resolveReaction(off, 'p2')).toEqual({ ok: false, error: 'FORBIDDEN' })

    const removed = expectOk(removeParticipant(buildTable(), 'p1', 'p2'))
    expect(resolveReaction(removed, 'p2')).toEqual({ ok: false, error: 'FORBIDDEN' })

    expect(resolveReaction(buildRetro(), 'p2')).toEqual({ ok: false, error: 'WRONG_MODE' })
  })
})

describe('setThrowsEnabled', () => {
  it('lets only the facilitator switch throws', () => {
    const room = buildTable()
    expect(setThrowsEnabled(room, 'p2', false)).toEqual({ ok: false, error: 'FORBIDDEN' })
    const off = expectOk(setThrowsEnabled(room, 'p1', false)) as PokerRoom
    expect(off.throwsEnabled).toBe(false)
  })

  it('leaves the reactions switch alone', () => {
    const off = expectOk(setThrowsEnabled(buildTable(), 'p1', false)) as PokerRoom
    expect(off.reactionsEnabled).toBe(true)
  })

  it('returns the same room when the value does not change, and refuses retro rooms', () => {
    const room = buildTable()
    expect(expectOk(setThrowsEnabled(room, 'p1', true))).toBe(room)
    expect(setThrowsEnabled(buildRetro(), 'p1', false)).toEqual({
      ok: false,
      error: 'WRONG_MODE',
    })
  })
})

describe('resolveThrow', () => {
  const tableThrow = { kind: 'tomato', aim: { type: 'table' }, named: false } as const
  const seatThrow = (kind: ThrowKind, participantId: string) =>
    ({ kind, aim: { type: 'seat', participantId }, named: false }) as const

  it('lets a participant throw anything at the table, anonymously by default', () => {
    expect(resolveThrow(buildTable(), 'p2', tableThrow)).toEqual({
      ok: true,
      value: { authorName: null },
    })
  })

  it('names the thrower only when they chose to', () => {
    const named = resolveThrow(buildTable(), 'p2', { ...tableThrow, named: true })
    expect(named).toEqual({ ok: true, value: { authorName: expect.any(String) } })
    if (!named.ok) throw new Error('expected ok')
    expect(named.value.authorName).toBe(buildTable().participants.p2?.name)
  })

  it('lets a participant throw the friendly items at another seat', () => {
    for (const kind of ['confetti', 'paper-plane', 'paper-ball'] as const) {
      expect(resolveThrow(buildTable(), 'p2', seatThrow(kind, 'p3')).ok).toBe(true)
    }
  })

  it('refuses a tomato at a seat but not at the table', () => {
    expect(resolveThrow(buildTable(), 'p2', seatThrow('tomato', 'p3'))).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(resolveThrow(buildTable(), 'p2', tableThrow).ok).toBe(true)
  })

  it('refuses a throw at yourself', () => {
    expect(resolveThrow(buildTable(), 'p2', seatThrow('confetti', 'p2'))).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })

  it('refuses a target named after an inherited object property', () => {
    for (const participantId of ['__proto__', 'constructor', 'toString']) {
      expect(resolveThrow(buildTable(), 'p2', seatThrow('confetti', participantId))).toEqual({
        ok: false,
        error: 'FORBIDDEN',
      })
    }
  })

  it('refuses a target that is not in the room, and one that was removed', () => {
    expect(resolveThrow(buildTable(), 'p2', seatThrow('confetti', 'nobody'))).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    const removed = expectOk(removeParticipant(buildTable(), 'p1', 'p3'))
    expect(resolveThrow(removed, 'p2', seatThrow('confetti', 'p3'))).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
  })

  it('still lets someone throw at a seat that is only disconnected', () => {
    const away = disconnectParticipant(buildTable(), 'p3', 3000)
    expect(resolveThrow(away, 'p2', seatThrow('confetti', 'p3')).ok).toBe(true)
  })

  it('refuses a removed thrower, and everyone when throws are off', () => {
    const removed = expectOk(removeParticipant(buildTable(), 'p1', 'p2'))
    expect(resolveThrow(removed, 'p2', tableThrow)).toEqual({ ok: false, error: 'FORBIDDEN' })

    const off = expectOk(setThrowsEnabled(buildTable(), 'p1', false))
    expect(resolveThrow(off, 'p2', tableThrow)).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('refuses retro rooms, where the retro event keeps working', () => {
    expect(resolveThrow(buildRetro(), 'p2', tableThrow)).toEqual({
      ok: false,
      error: 'WRONG_MODE',
    })
  })
})

describe('poker room view', () => {
  it('exposes each signal and the reactions switch to every viewer', () => {
    const raised = expectOk(setParticipantSignal(buildTable(), 'p2', 'context')) as PokerRoom
    const view = pokerView(raised, 'p3')

    expect(view.reactionsEnabled).toBe(true)
    expect(view.participants.map(({ id, signal }) => [id, signal])).toEqual([
      ['p1', null],
      ['p2', 'context'],
      ['p3', null],
    ])
  })

  it('exposes the throws switch, on for a new room', () => {
    expect(buildTable().throwsEnabled).toBe(true)
    expect(pokerView(buildTable(), 'p3').throwsEnabled).toBe(true)
  })

  it('still exposes no vote before the reveal', () => {
    const voted = expectOk(castVote(buildTable(), 'p2', '5')) as PokerRoom
    const view = pokerView(expectOk(setParticipantSignal(voted, 'p2', 'hand')) as PokerRoom, 'p3')

    expect(view.phase).toBe('voting')
    expect(JSON.stringify(view)).not.toContain('"votes"')
    expect(view.participants.find(({ id }) => id === 'p2')?.hasVoted).toBe(true)
  })
})
