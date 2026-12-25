import { hasPhase, PHASE, type PokerRoomView, type RoomGroup } from '@sprintkit/shared'
import { activeGroup } from './group-turn.ts'
import { nobodyVotedInTurn } from './table-mood.ts'

export type CardScriptView = Pick<
  PokerRoomView,
  'groups' | 'activeGroupId' | 'participants' | 'groupResults' | 'phase'
>

export const CARD_STEP = {
  assign: 'assign',
  call: 'call',
  reveal: 'reveal',
  confirm: 'confirm',
  nextCard: 'nextCard',
} as const

export type CardStep =
  | { kind: typeof CARD_STEP.assign }
  | { kind: typeof CARD_STEP.call; group: RoomGroup }
  | { kind: typeof CARD_STEP.reveal; group: RoomGroup; ready: boolean }
  | {
      kind: typeof CARD_STEP.confirm
      group: RoomGroup
      // Null when there is no proposal and no card was picked yet.
      value: string | null
      next: RoomGroup | null
    }
  // `open` is the group whose turn was never revealed, so closing the card would drop its value.
  | { kind: typeof CARD_STEP.nextCard; open: RoomGroup | null }

// What the facilitator chose on screen and has not sent yet.
export interface CardChoice {
  picked: { groupId: string; card: string } | null
  editingGroupId: string | null
}

export const GROUP_ROW_STATUS = {
  queued: 'queued',
  voting: 'voting',
  revealed: 'revealed',
  proposed: 'proposed',
  confirmed: 'confirmed',
} as const

export type GroupRowStatus = (typeof GROUP_ROW_STATUS)[keyof typeof GROUP_ROW_STATUS]

export interface GroupRow {
  group: RoomGroup
  status: GroupRowStatus
  value: string | null
  hasResult: boolean
  memberCount: number
  votedCount: number
}

export const DISCARD_RISK = { votes: 'votes', final: 'final', turn: 'turn' } as const
export type DiscardRiskKind = (typeof DISCARD_RISK)[keyof typeof DISCARD_RISK]

export interface DiscardRisk {
  risk: DiscardRiskKind
  groupName: string
}

function resultOf(view: CardScriptView, groupId: string) {
  return view.groupResults.find((result) => result.groupId === groupId)
}

function connectedMembersOf(view: CardScriptView, groupId: string) {
  return view.participants.filter(
    (participant) => participant.connected && participant.groupId === groupId,
  )
}

export function cardStepOf(view: CardScriptView, { picked, editingGroupId }: CardChoice): CardStep {
  const confirm = (group: RoomGroup, next: RoomGroup | null): CardStep => {
    const result = resultOf(view, group.id)
    const chosen = picked?.groupId === group.id ? picked.card : null
    const value = chosen ?? result?.final ?? result?.proposal ?? null
    return { kind: CARD_STEP.confirm, group, value, next }
  }

  const edited = view.groups.find((group) => group.id === editingGroupId)
  if (edited && resultOf(view, edited.id)) return confirm(edited, null)

  const nobodyAssigned = view.participants.every(
    (participant) => !view.groups.some((group) => group.id === participant.groupId),
  )
  if (nobodyAssigned && view.groupResults.length === 0) return { kind: CARD_STEP.assign }

  const turn = activeGroup(view)
  const next =
    view.groups.find(
      (group) =>
        group.id !== turn?.id &&
        !resultOf(view, group.id) &&
        connectedMembersOf(view, group.id).length > 0,
    ) ?? null

  if (turn && !hasPhase(view, PHASE.revealed)) {
    // While the cards are turning the reveal is already on its way.
    const ready = hasPhase(view, PHASE.voting) && !nobodyVotedInTurn(view)
    // A group that went offline without voting must not hold the card.
    if (ready || connectedMembersOf(view, turn.id).length > 0) {
      return { kind: CARD_STEP.reveal, group: turn, ready }
    }
  }
  if (turn && hasPhase(view, PHASE.revealed)) {
    const result = resultOf(view, turn.id)
    if (result && result.final === null) return confirm(turn, next)
  }
  if (next) return { kind: CARD_STEP.call, group: next }

  const unconfirmed = view.groups.find((group) => resultOf(view, group.id)?.final === null)
  if (unconfirmed) return confirm(unconfirmed, null)
  if (view.groupResults.length > 0) {
    const open = turn && !hasPhase(view, PHASE.revealed) ? turn : null
    return { kind: CARD_STEP.nextCard, open }
  }
  return { kind: CARD_STEP.assign }
}

export function groupRowsOf(view: CardScriptView): GroupRow[] {
  const turn = activeGroup(view)
  return view.groups.map((group) => {
    const result = resultOf(view, group.id)
    const members = connectedMembersOf(view, group.id)
    const inTurn = turn?.id === group.id
    let status: GroupRowStatus = GROUP_ROW_STATUS.queued
    if (inTurn && !hasPhase(view, PHASE.revealed)) status = GROUP_ROW_STATUS.voting
    else if (result && result.final !== null) status = GROUP_ROW_STATUS.confirmed
    else if (result) status = inTurn ? GROUP_ROW_STATUS.revealed : GROUP_ROW_STATUS.proposed
    return {
      group,
      status,
      value: result?.value ?? null,
      hasResult: result !== undefined,
      memberCount: members.length,
      votedCount: members.filter((member) => member.hasVoted).length,
    }
  })
}

/** What giving the turn to `targetGroupId` (again or anew) would throw away. */
export function discardRisksOf(view: CardScriptView, targetGroupId: string | null): DiscardRisk[] {
  const risks: DiscardRisk[] = []
  const turn = activeGroup(view)
  if (turn && !hasPhase(view, PHASE.revealed) && !nobodyVotedInTurn(view)) {
    risks.push({ risk: DISCARD_RISK.votes, groupName: turn.name })
  }
  const target = view.groups.find((group) => group.id === targetGroupId)
  if (target && resultOf(view, target.id)?.final != null) {
    risks.push({ risk: DISCARD_RISK.final, groupName: target.name })
  }
  return risks
}
