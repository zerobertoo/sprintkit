import { isSeatThrowKind, THROW_AIM, THROW_KINDS, type ThrowKind } from '@sprintkit/shared'

export const AIMING_PHASE = { idle: 'idle', aiming: 'aiming' } as const

export type AimingState =
  | { phase: typeof AIMING_PHASE.idle }
  | { phase: typeof AIMING_PHASE.aiming; kind: ThrowKind; named: boolean }

export type AimingAction =
  | { type: 'pick'; kind: ThrowKind }
  | { type: 'toggleNamed' }
  | { type: 'cancel' }
  | { type: 'thrown' }

export type AimTarget =
  { type: typeof THROW_AIM.table } | { type: typeof THROW_AIM.seat; participantId: string }

export const IDLE_AIMING: AimingState = { phase: AIMING_PHASE.idle }

export function isAiming(
  state: AimingState,
): state is Extract<AimingState, { phase: typeof AIMING_PHASE.aiming }> {
  return state.phase === AIMING_PHASE.aiming
}

export function isPickedKind(state: AimingState, kind: ThrowKind): boolean {
  return isAiming(state) && state.kind === kind
}

export function nextAimingState(state: AimingState, action: AimingAction): AimingState {
  switch (action.type) {
    case 'pick':
      if (isPickedKind(state, action.kind)) return IDLE_AIMING
      return {
        phase: AIMING_PHASE.aiming,
        kind: action.kind,
        named: isAiming(state) ? state.named : false,
      }
    case 'toggleNamed':
      return isAiming(state) ? { ...state, named: !state.named } : state
    default:
      return IDLE_AIMING
  }
}

export function aimTargets(participantIds: string[], viewerId: string): AimTarget[] {
  return [
    { type: THROW_AIM.table },
    ...participantIds
      .filter((participantId) => participantId !== viewerId)
      .map((participantId) => ({ type: THROW_AIM.seat, participantId }) as const),
  ]
}

export function availableKinds(target: AimTarget): ThrowKind[] {
  return target.type === THROW_AIM.seat ? THROW_KINDS.filter(isSeatThrowKind) : [...THROW_KINDS]
}

/** Whether the picked item can land at this target; a tomato only flies at the table. */
export function canLandAt(state: AimingState, target: AimTarget): boolean {
  return isAiming(state) && availableKinds(target).includes(state.kind)
}
