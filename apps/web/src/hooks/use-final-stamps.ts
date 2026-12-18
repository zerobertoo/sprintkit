import type { PokerRoomView } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'
import {
  STAMP_TARGET,
  type StampSnapshot,
  stampSnapshotOf,
  stampsDue,
} from '../lib/effects/stamp.ts'
import { SOUND_CUE } from '../lib/sound/sound-cues.ts'
import { useEffectsStore } from '../stores/effects-store.ts'
import { useRoomStore } from '../stores/room-store.ts'
import { useMotionLevel } from './use-motion-level.ts'
import { useSound } from './use-sound.ts'

const STAMP_VISIBLE_MS = 600

interface FinalStamps {
  groupIds: ReadonlySet<string>
  total: boolean
  // Changes on every stamp: used as a key, it restarts the animation when a second stamp lands before the first ends.
  version: number
}

const NO_STAMPS: FinalStamps = { groupIds: new Set(), total: false, version: 0 }

/**
 * Tells which values were just confirmed so they can drop in, and plays the thud and the dust puff.
 * Calm mode only changes the text: no motion, no puff, and the cue is silenced there. The baseline resets while
 * offline, so catching up after a reconnect never stamps, and neither does joining a room that already has finals.
 */
export function useFinalStamps(
  view: Pick<PokerRoomView, 'groups' | 'groupResults' | 'totalEnabled' | 'cards'>,
): FinalStamps {
  const online = useRoomStore((state) => state.online)
  const { calm } = useMotionLevel()
  const { play } = useSound()
  const [stamps, setStamps] = useState<FinalStamps>(NO_STAMPS)
  const baseline = useRef<StampSnapshot | null>(null)
  const lastGroupResults = useRef<typeof view.groupResults | null>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
    },
    [],
  )

  useEffect(() => {
    if (!online) {
      baseline.current = null
      return
    }
    if (lastGroupResults.current === view.groupResults) return
    lastGroupResults.current = view.groupResults
    const current = stampSnapshotOf(view)
    const targets = stampsDue(baseline.current, current)
    baseline.current = current
    if (targets.length === 0) return
    play(SOUND_CUE.gavelThud)
    if (calm) return
    useEffectsStore.getState().requestPuff()
    setStamps((shown) => ({
      version: shown.version + 1,
      groupIds: new Set(
        targets.flatMap((target) => (target.kind === STAMP_TARGET.group ? [target.groupId] : [])),
      ),
      total: targets.some((target) => target.kind === STAMP_TARGET.total),
    }))
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(
      () => setStamps((shown) => ({ ...NO_STAMPS, version: shown.version })),
      STAMP_VISIBLE_MS,
    )
  }, [online, view, calm, play])

  return stamps
}
