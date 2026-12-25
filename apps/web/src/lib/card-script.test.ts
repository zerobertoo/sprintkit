import type { ParticipantView, PokerRoomView } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  CARD_STEP,
  cardStepOf,
  DISCARD_RISK,
  discardRisksOf,
  GROUP_ROW_STATUS,
  groupRowsOf,
} from './card-script.ts'

const DEV = { id: 'g-dev', name: 'Dev' }
const QA = { id: 'g-qa', name: 'QA' }
const NO_CHOICE = { picked: null, editingGroupId: null }

function person(
  id: string,
  groupId: string | null,
  overrides: Partial<ParticipantView> = {},
): ParticipantView {
  return {
    id,
    name: id,
    connected: true,
    joinedAt: 1,
    avatarSeed: id,
    hasVoted: false,
    signal: null,
    groupId,
    ...overrides,
  }
}

function kept(groupId: string, proposal: string | null, final: string | null = null) {
  return {
    groupId,
    proposal,
    final,
    value: final ?? proposal,
    results: {},
  } as PokerRoomView['groupResults'][number]
}

interface Options {
  participants?: ParticipantView[]
  activeGroupId?: string | null
  groupResults?: PokerRoomView['groupResults']
  revealed?: boolean
}

function room({
  participants = [person('davi', DEV.id), person('quenia', QA.id)],
  activeGroupId = null,
  groupResults = [],
  revealed = false,
}: Options = {}): PokerRoomView {
  return {
    groups: [DEV, QA],
    participants,
    activeGroupId,
    groupResults,
    phase: revealed ? 'revealed' : 'voting',
  } as unknown as PokerRoomView
}

const stepOf = (view: PokerRoomView) => cardStepOf(view, NO_CHOICE)
const choiceOf = (groupId: string, card: string) => ({
  picked: { groupId, card },
  editingGroupId: null,
})

describe('cardStepOf', () => {
  it('asks to assign people while nobody is in a group', () => {
    const view = room({ participants: [person('davi', null)] })
    expect(stepOf(view)).toEqual({ kind: CARD_STEP.assign })
  })

  it('calls the first group with somebody connected', () => {
    expect(stepOf(room())).toEqual({ kind: CARD_STEP.call, group: DEV })
  })

  it('skips a group whose members are all disconnected', () => {
    const participants = [person('davi', DEV.id, { connected: false }), person('quenia', QA.id)]
    expect(stepOf(room({ participants }))).toEqual({ kind: CARD_STEP.call, group: QA })
  })

  it('reveals the group in turn, only once somebody of it voted', () => {
    expect(stepOf(room({ activeGroupId: DEV.id }))).toEqual({
      kind: CARD_STEP.reveal,
      group: DEV,
      ready: false,
    })
    const participants = [person('davi', DEV.id, { hasVoted: true }), person('quenia', QA.id)]
    expect(stepOf(room({ activeGroupId: DEV.id, participants }))).toEqual({
      kind: CARD_STEP.reveal,
      group: DEV,
      ready: true,
    })
  })

  it('confirms the revealed proposal and names the group that comes next', () => {
    const view = room({ activeGroupId: DEV.id, revealed: true, groupResults: [kept(DEV.id, '5')] })
    expect(stepOf(view)).toEqual({ kind: CARD_STEP.confirm, group: DEV, value: '5', next: QA })
  })

  it('confirms the picked card instead of the proposal', () => {
    const view = room({ activeGroupId: DEV.id, revealed: true, groupResults: [kept(DEV.id, '5')] })
    expect(cardStepOf(view, choiceOf(DEV.id, '8'))).toMatchObject({ value: '8' })
  })

  it('ignores a card picked for another group', () => {
    const view = room({ activeGroupId: DEV.id, revealed: true, groupResults: [kept(DEV.id, '5')] })
    expect(cardStepOf(view, choiceOf(QA.id, '8'))).toMatchObject({ value: '5' })
  })

  it('has no value to confirm when there is no proposal and nothing was picked', () => {
    const view = room({ activeGroupId: DEV.id, revealed: true, groupResults: [kept(DEV.id, null)] })
    expect(stepOf(view)).toMatchObject({ kind: CARD_STEP.confirm, value: null })
  })

  it('moves on to the queued group once the revealed one is confirmed', () => {
    const view = room({
      activeGroupId: DEV.id,
      revealed: true,
      groupResults: [kept(DEV.id, '5', '5')],
    })
    expect(stepOf(view)).toEqual({ kind: CARD_STEP.call, group: QA })
  })

  it('confirms a skipped group instead of estimating it again', () => {
    const view = room({ groupResults: [kept(DEV.id, '5'), kept(QA.id, '3', '3')] })
    expect(stepOf(view)).toEqual({ kind: CARD_STEP.confirm, group: DEV, value: '5', next: null })
  })

  it('offers the next card when every group with people is confirmed', () => {
    const view = room({ groupResults: [kept(DEV.id, '5', '5'), kept(QA.id, '3', '3')] })
    expect(stepOf(view)).toEqual({ kind: CARD_STEP.nextCard, open: null })
  })

  // The result of the group in turn is hidden while it votes, so closing here would drop it unseen.
  it('asks before the next card while a turn is still open', () => {
    const participants = [person('davi', DEV.id, { connected: false }), person('quenia', QA.id)]
    const view = room({
      activeGroupId: DEV.id,
      participants,
      groupResults: [kept(QA.id, '3', '3')],
    })
    expect(stepOf(view)).toEqual({ kind: CARD_STEP.nextCard, open: DEV })
  })

  it('does not offer a second reveal while the cards are turning', () => {
    const participants = [person('davi', DEV.id, { hasVoted: true }), person('quenia', QA.id)]
    const view = {
      ...room({ activeGroupId: DEV.id, participants }),
      phase: 'revealing',
    } as PokerRoomView
    expect(stepOf(view)).toEqual({ kind: CARD_STEP.reveal, group: DEV, ready: false })
  })

  it('confirms the group being edited, without calling another', () => {
    const view = room({ groupResults: [kept(DEV.id, '5', '5')] })
    expect(cardStepOf(view, { picked: null, editingGroupId: DEV.id })).toEqual({
      kind: CARD_STEP.confirm,
      group: DEV,
      value: '5',
      next: null,
    })
  })

  it('ignores an edit of a group that has no result or no longer exists', () => {
    for (const editingGroupId of [QA.id, 'g-removed']) {
      expect(cardStepOf(room(), { picked: null, editingGroupId })).toEqual({
        kind: CARD_STEP.call,
        group: DEV,
      })
    }
  })
})

describe('groupRowsOf', () => {
  it('describes each group by where it is in the card', () => {
    const participants = [person('davi', DEV.id, { hasVoted: true }), person('quenia', QA.id)]
    const [dev, qa] = groupRowsOf(room({ activeGroupId: DEV.id, participants }))
    expect(dev).toEqual({
      group: DEV,
      status: GROUP_ROW_STATUS.voting,
      value: null,
      hasResult: false,
      memberCount: 1,
      votedCount: 1,
    })
    expect(qa?.status).toBe(GROUP_ROW_STATUS.queued)
  })

  it.each([
    [kept(DEV.id, '5'), DEV.id, true, GROUP_ROW_STATUS.revealed],
    [kept(DEV.id, '5'), null, false, GROUP_ROW_STATUS.proposed],
    [kept(DEV.id, '5', '8'), DEV.id, true, GROUP_ROW_STATUS.confirmed],
  ])('marks %o with turn %s as %s', (result, activeGroupId, revealed, status) => {
    const [dev] = groupRowsOf(room({ activeGroupId, revealed, groupResults: [result] }))
    expect(dev?.status).toBe(status)
    expect(dev?.value).toBe(result.value)
  })
})

describe('discardRisksOf', () => {
  const voted = [person('davi', DEV.id, { hasVoted: true }), person('quenia', QA.id)]

  it('warns about votes that are not revealed yet, naming the group that cast them', () => {
    const view = room({ activeGroupId: DEV.id, participants: voted })
    for (const target of [QA.id, DEV.id, null]) {
      expect(discardRisksOf(view, target)).toEqual([{ risk: DISCARD_RISK.votes, groupName: 'Dev' }])
    }
  })

  it('warns about a confirmed value of the group about to vote again', () => {
    const view = room({ groupResults: [kept(DEV.id, '5', '5')] })
    expect(discardRisksOf(view, DEV.id)).toEqual([{ risk: DISCARD_RISK.final, groupName: 'Dev' }])
    expect(discardRisksOf(view, QA.id)).toEqual([])
  })

  it('warns about both when both would be lost', () => {
    const participants = [person('davi', DEV.id), person('quenia', QA.id, { hasVoted: true })]
    const view = room({
      activeGroupId: QA.id,
      participants,
      groupResults: [kept(DEV.id, '5', '5')],
    })
    expect(discardRisksOf(view, DEV.id)).toEqual([
      { risk: DISCARD_RISK.votes, groupName: 'QA' },
      { risk: DISCARD_RISK.final, groupName: 'Dev' },
    ])
  })

  it('is silent while there is nothing to lose', () => {
    const view = room({ activeGroupId: DEV.id, revealed: true, participants: voted })
    expect(discardRisksOf(view, QA.id)).toEqual([])
  })
})
