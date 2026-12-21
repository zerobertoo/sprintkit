import type { RetroColumnDef } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { resolveReaction, setParticipantSignal, setReactionsEnabled } from './interaction-rules.ts'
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
