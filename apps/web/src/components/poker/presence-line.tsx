import { AnimatePresence, motion } from 'motion/react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { MOTION } from '../../lib/motion/tokens.ts'
import { PRESENCE_KIND_TRAITS, type PresenceChange } from '../../lib/presence-changes.ts'

// A floating line under the header, like the offline notice: it takes no space, so nothing shifts when it appears.
// The live region stays mounted so screen readers pick up each announcement.
export function PresenceLine({ announcement }: { announcement: PresenceChange | null }) {
  const copy = useCopy()
  const { calm } = useMotionLevel()
  const arrivalWording = announcement && PRESENCE_KIND_TRAITS[announcement.kind].arrivalWording

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute top-full left-1/2 z-40 mt-2 -translate-x-1/2"
    >
      <AnimatePresence>
        {arrivalWording && announcement && (
          <motion.p
            key={`${announcement.id}-${announcement.kind}`}
            initial={{ opacity: 0, y: calm ? 0 : -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={calm ? { duration: MOTION.duration.fade } : MOTION.spring.pop}
            className="m-0 w-max max-w-[calc(100vw-3rem)] rounded-md border border-border-strong bg-surface px-4 py-2 text-[0.8125rem] shadow-small-card"
          >
            {copy.room.presence[arrivalWording](announcement.name)}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
