import { afterEach, describe, expect, it, vi } from 'vitest'
import { DISCARD_RISK } from '../lib/card-script.ts'
import { useCardScriptStore } from './card-script-store.ts'

const store = () => useCardScriptStore.getState()

afterEach(() => store().reset())

describe('guard', () => {
  it('runs at once when nothing would be lost', () => {
    const run = vi.fn()
    store().guard(null, 'Dev', run)
    expect(run).toHaveBeenCalledOnce()
    expect(store().pending).toBeNull()
  })

  it('holds the action until the discard is accepted, and runs it once', () => {
    const run = vi.fn()
    store().guard(DISCARD_RISK.votes, 'Dev', run)
    expect(run).not.toHaveBeenCalled()
    expect(store().pending).toMatchObject({ risk: DISCARD_RISK.votes, groupName: 'Dev' })
    store().accept()
    store().accept()
    expect(run).toHaveBeenCalledOnce()
    expect(store().pending).toBeNull()
  })

  it('drops the action when the facilitator keeps what is there', () => {
    const run = vi.fn()
    store().guard(DISCARD_RISK.final, 'Dev', run)
    store().keep()
    store().accept()
    expect(run).not.toHaveBeenCalled()
  })
})

describe('reset', () => {
  it('forgets every unsent choice', () => {
    store().pick('g-dev', '8')
    store().edit('g-dev')
    store().guard(DISCARD_RISK.votes, 'Dev', vi.fn())
    store().reset()
    expect(store()).toMatchObject({ picked: null, editingGroupId: null, pending: null })
  })
})
