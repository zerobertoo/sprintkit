import { describe, expect, it, vi } from 'vitest'
import { type CardActions, runCardStep } from './card-actions.ts'
import { CARD_STEP } from './card-script.ts'

const DEV = { id: 'g-dev', name: 'Dev' }
const QA = { id: 'g-qa', name: 'QA' }

function actions(setFinalSucceeds = true) {
  const calls: string[] = []
  const recorded: CardActions = {
    openPeople: () => void calls.push('people'),
    openTurn: vi.fn(async (groupId: string) => void calls.push(`open:${groupId}`)),
    reveal: async () => void calls.push('reveal'),
    setFinal: async (groupId, card) => {
      calls.push(`final:${groupId}:${card}`)
      return setFinalSucceeds
    },
    newCard: async () => void calls.push('newCard'),
  }
  return { calls, recorded }
}

describe('runCardStep', () => {
  it.each([
    [{ kind: CARD_STEP.assign }, ['people']],
    [{ kind: CARD_STEP.call, group: DEV }, ['open:g-dev']],
    [{ kind: CARD_STEP.reveal, group: DEV, ready: true }, ['reveal']],
    [{ kind: CARD_STEP.reveal, group: DEV, ready: false }, []],
    [{ kind: CARD_STEP.nextCard, open: null }, ['newCard']],
  ])('runs %o', async (step, expected) => {
    const { calls, recorded } = actions()
    await runCardStep(step, null, recorded)
    expect(calls).toEqual(expected)
  })

  const confirmDev = { kind: CARD_STEP.confirm, group: DEV, value: '5', next: QA }

  it('confirms and then calls the next group', async () => {
    const { calls, recorded } = actions()
    await runCardStep(confirmDev, DEV.id, recorded)
    expect(calls).toEqual(['final:g-dev:5', 'open:g-qa'])
  })

  it('does not call the next group when the confirmation is refused', async () => {
    const { calls, recorded } = actions(false)
    await runCardStep(confirmDev, DEV.id, recorded)
    expect(calls).toEqual(['final:g-dev:5'])
  })

  it('does nothing while there is no value to confirm', async () => {
    const { calls, recorded } = actions()
    await runCardStep({ ...confirmDev, value: null }, DEV.id, recorded)
    expect(calls).toEqual([])
  })
})
