import { ERROR_CODE } from '@sprintkit/shared'
import { useCallback } from 'react'
import { type AimTarget, isAiming } from '../lib/throws/aiming.ts'
import { useAimingStore } from '../stores/aiming-store.ts'
import { useRoomStore } from '../stores/room-store.ts'
import { useCopy } from './use-copy.ts'

export const THROW_RETURN_FOCUS_ATTRIBUTE = 'data-throw-return-focus'

export function returnFocusToThrowTrigger() {
  document
    .querySelector<HTMLElement>(`[${THROW_RETURN_FOCUS_ATTRIBUTE}]`)
    ?.focus({ preventScroll: true })
}

/** Sends the picked item at a target; a refused throw keeps aiming so the person can try again. */
export function useAimThrow(): (target: AimTarget) => Promise<void> {
  const copy = useCopy()
  const sendPokerThrow = useRoomStore((state) => state.sendPokerThrow)

  return useCallback(
    async (target) => {
      const { aiming, dispatch, setNotice } = useAimingStore.getState()
      if (!isAiming(aiming)) return
      const error = await sendPokerThrow({ kind: aiming.kind, aim: target, named: aiming.named })
      if (!error) {
        dispatch({ type: 'thrown' })
        returnFocusToThrowTrigger()
        return
      }
      if (error === ERROR_CODE.forbidden) {
        dispatch({ type: 'cancel' })
        return
      }
      setNotice(error === ERROR_CODE.rateLimited ? copy.throws.tooFast : copy.throws.failed)
    },
    [copy, sendPokerThrow],
  )
}
