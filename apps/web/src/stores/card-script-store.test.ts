import { afterEach, describe, expect, it, vi } from 'vitest'
import { DISCARD_RISK } from '../lib/card-script.ts'
import { useCardScriptStore } from './card-script-store.ts'

const store = () => useCardScriptStore.getState()
const VOTES = { risk: DISCARD_RISK.votes, groupName: 'Dev' }

afterEach(() => store().reset())

describe('guard', () => {
  it('runs at once when nothing would be lost', () => {
    const run = vi.fn()
    store().guard([], run)
    expect(run).toHaveBeenCalledOnce()
    expect(store().pending).toBeNull()
  })

  it('holds the action until the discard is accepted, and runs it once', () => {
    const run = vi.fn()
    store().guard([VOTES], run)
    expect(run).not.toHaveBeenCalled()
    expect(store().pending).toMatchObject({ risks: [VOTES] })
    store().accept()
    store().accept()
    expect(run).toHaveBeenCalledOnce()
    expect(store().pending).toBeNull()
  })

  it('drops the action when the facilitator keeps what is there', () => {
    const run = vi.fn()
    store().guard([{ risk: DISCARD_RISK.final, groupName: 'Dev' }], run)
    store().keep()
    store().accept()
    expect(run).not.toHaveBeenCalled()
  })
})

describe('reset', () => {
  it('forgets every unsent choice', () => {
    store().pick('g-dev', '8')
    store().edit('g-dev')
    store().guard([VOTES], vi.fn())
    store().reset()
    expect(store()).toMatchObject({ picked: null, editingGroupId: null, pending: null })
  })
})

describe('edit', () => {
  it('lets go of the group on a second press', () => {
    store().edit('g-dev')
    store().edit('g-qa')
    expect(store().editingGroupId).toBe('g-qa')
    store().edit('g-qa')
    expect(store().editingGroupId).toBeNull()
  })
})
