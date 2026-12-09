import { describe, expect, it } from 'vitest'
import {
  createRetroRoom,
  cursorsActive,
  mayRelayLiveDrag,
  setRetroArrangeMode,
  setRetroCursorsEnabled,
} from './retro-rules.ts'
import { addParticipant, expectOk, walkToRetroStage } from './room-fixtures.ts'
import { toRoomView } from './room-view.ts'
import type { RetroRoom } from './types.ts'

function buildRetro(): RetroRoom {
  const room = createRetroRoom({
    roomId: 'retro-1',
    facilitatorName: 'Ana',
    facilitatorId: 'p1',
    facilitatorToken: 't1',
    columns: [{ id: 'good', title: 'Went well', tone: 'positive' }],
    now: 1000,
  })
  return addParticipant(room, 'Bia', 'p2', 1100) as RetroRoom
}

function discussing(room: RetroRoom): RetroRoom {
  return expectOk(walkToRetroStage(room, 'p1', 'discussing')) as RetroRoom
}

describe('cursors in a retro room', () => {
  it('start switched off, because everyone arranges and a cursor would point at the dragger', () => {
    const room = buildRetro()
    expect(room.cursorsEnabled).toBe(false)
    expect(cursorsActive(discussing(room))).toBe(false)
  })

  it('are switched on by the facilitator only, and only count while discussing', () => {
    const room = buildRetro()
    expect(setRetroCursorsEnabled(room, 'p2', true)).toEqual({ ok: false, error: 'FORBIDDEN' })
    const on = expectOk(setRetroCursorsEnabled(room, 'p1', true)) as RetroRoom
    expect(cursorsActive(on)).toBe(false)
    expect(cursorsActive(discussing(on))).toBe(true)
  })

  it('can be switched off again', () => {
    const on = expectOk(setRetroCursorsEnabled(buildRetro(), 'p1', true)) as RetroRoom
    const off = expectOk(setRetroCursorsEnabled(on, 'p1', false)) as RetroRoom
    expect(cursorsActive(discussing(off))).toBe(false)
  })

  it('stay as they are when the facilitator changes who may arrange', () => {
    const on = expectOk(setRetroCursorsEnabled(buildRetro(), 'p1', true)) as RetroRoom
    const onlyFacilitator = expectOk(setRetroArrangeMode(on, 'p1', 'facilitator')) as RetroRoom
    expect(onlyFacilitator.cursorsEnabled).toBe(true)
    const everyone = expectOk(setRetroArrangeMode(onlyFacilitator, 'p1', 'everyone')) as RetroRoom
    expect(everyone.cursorsEnabled).toBe(true)
  })

  it('are shown in the view so the switch reflects the room', () => {
    const view = toRoomView(buildRetro(), 'p2', 2000)
    expect(view.kind === 'retro' && view.cursorsEnabled).toBe(false)
  })
})

describe('mayRelayLiveDrag', () => {
  it('lets everyone drag by default, but never a stranger', () => {
    const room = buildRetro()
    expect(room.arrangeMode).toBe('everyone')
    expect(mayRelayLiveDrag(room, 'p1')).toBe(true)
    expect(mayRelayLiveDrag(room, 'p2')).toBe(true)
    expect(mayRelayLiveDrag(room, 'stranger')).toBe(false)
  })

  it('leaves dragging to the facilitator once the room is restricted', () => {
    const room = expectOk(setRetroArrangeMode(buildRetro(), 'p1', 'facilitator')) as RetroRoom
    expect(mayRelayLiveDrag(room, 'p1')).toBe(true)
    expect(mayRelayLiveDrag(room, 'p2')).toBe(false)
  })
})
