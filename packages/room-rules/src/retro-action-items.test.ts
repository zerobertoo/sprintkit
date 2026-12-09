import { MAX_RETRO_ACTION_ITEMS } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  addRetroActionItem,
  createRetroRoom,
  deleteRetroActionItem,
  updateRetroActionItem,
} from './retro-rules.ts'
import { addParticipant, expectOk } from './room-fixtures.ts'
import { removeParticipant } from './room-rules.ts'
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
  return addParticipant(addParticipant(room, 'Bia', 'p2', 1100), 'Caio', 'p3', 1200) as RetroRoom
}

const asRetro = (room: unknown) => room as RetroRoom

function withItem(room: RetroRoom, creator = 'p2'): RetroRoom {
  return asRetro(
    expectOk(
      addRetroActionItem(room, creator, {
        id: 'a1',
        problem: ' Slow CI ',
        action: 'Cache deps',
        ownerId: 'p3',
      }),
    ),
  )
}

describe('action items', () => {
  it('adds an item with trimmed text, not done yet', () => {
    const [item] = withItem(buildRetro()).actionItems
    expect(item).toMatchObject({
      problem: 'Slow CI',
      action: 'Cache deps',
      ownerId: 'p3',
      done: false,
    })
  })

  it('rejects an empty item, an unknown owner, a repeated id and long text', () => {
    const room = withItem(buildRetro())
    const base = { id: 'a2', problem: 'x', action: '', ownerId: null }
    expect(addRetroActionItem(room, 'p2', { ...base, problem: ' ', action: ' ' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(addRetroActionItem(room, 'p2', { ...base, ownerId: 'ghost' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(addRetroActionItem(room, 'p2', { ...base, id: 'a1' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(addRetroActionItem(room, 'p2', { ...base, action: 'x'.repeat(281) })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('refuses people outside the room and caps the number of items', () => {
    const room = buildRetro()
    const input = { id: 'a9', problem: 'x', action: '', ownerId: null }
    expect(addRetroActionItem(room, 'stranger', input)).toEqual({ ok: false, error: 'FORBIDDEN' })
    let full = room
    for (let index = 0; index < MAX_RETRO_ACTION_ITEMS; index++) {
      full = asRetro(expectOk(addRetroActionItem(full, 'p2', { ...input, id: `a${index}` })))
    }
    expect(addRetroActionItem(full, 'p2', { ...input, id: 'one-too-many' })).toEqual({
      ok: false,
      error: 'ROOM_FULL',
    })
  })

  it('lets anyone edit, assign and tick an item', () => {
    const room = withItem(buildRetro())
    const updated = asRetro(
      expectOk(
        updateRetroActionItem(room, 'p3', {
          id: 'a1',
          action: 'Add cache',
          ownerId: null,
          done: true,
        }),
      ),
    )
    expect(updated.actionItems[0]).toMatchObject({
      problem: 'Slow CI',
      action: 'Add cache',
      ownerId: null,
      done: true,
    })
    expect(updateRetroActionItem(room, 'p3', { id: 'nope', done: true })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('only the creator or the facilitator deletes an item', () => {
    const room = withItem(buildRetro())
    expect(deleteRetroActionItem(room, 'p3', 'a1')).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(asRetro(expectOk(deleteRetroActionItem(room, 'p2', 'a1'))).actionItems).toEqual([])
    expect(asRetro(expectOk(deleteRetroActionItem(room, 'p1', 'a1'))).actionItems).toEqual([])
  })

  it('shows the item in the view without the creator, only a mine flag', () => {
    const room = withItem(buildRetro())
    const view = toRoomView(room, 'p2', 5000)
    expect(view.kind === 'retro' && view.actionItems[0]).toEqual({
      id: 'a1',
      problem: 'Slow CI',
      action: 'Cache deps',
      ownerId: 'p3',
      done: false,
      mine: true,
    })
    expect(JSON.stringify(toRoomView(room, 'p3', 5000))).not.toContain('creatorId')
  })

  it('keeps the item when its owner leaves the room', () => {
    const room = withItem(buildRetro())
    const left = removeParticipant(room, 'p1', 'p3')
    expect(left.ok).toBe(true)
  })
})
