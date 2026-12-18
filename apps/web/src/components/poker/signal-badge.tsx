import type { SignalKind } from '@sprintkit/shared'
import { Hand, MessageCircleQuestion, Timer } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { MOTION } from '../../lib/motion/tokens.ts'

const SIGNAL_ICONS = { hand: Hand, context: MessageCircleQuestion, time: Timer } as const

interface SignalBadgeProps {
  signal: SignalKind | null
}

// Sits on the avatar's corner, out of the flow, so a seat is as tall with or without a signal.
export function SignalBadge({ signal }: SignalBadgeProps) {
  const copy = useCopy()
  const calm = useMotionLevel().level === 'calm'
  const Icon = signal ? SIGNAL_ICONS[signal] : null

  return (
    <AnimatePresence initial={false}>
      {signal && Icon && (
        <motion.span
          key={signal}
          initial={{ opacity: 0, scale: calm ? 1 : 0.4 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={calm ? { duration: MOTION.duration.fade } : MOTION.spring.pop}
          title={copy.signals.badge[signal]}
          className="absolute -top-1 -left-1 grid size-6 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground"
        >
          <Icon className="size-3.5" aria-hidden="true" />
          <span className="sr-only">{copy.signals.badge[signal]}</span>
        </motion.span>
      )}
    </AnimatePresence>
  )
}
