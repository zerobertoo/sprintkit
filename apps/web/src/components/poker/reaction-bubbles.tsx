import { AnimatePresence, motion } from 'motion/react'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { MOTION } from '../../lib/motion/tokens.ts'
import type { Bubble } from '../../lib/reaction-bubbles.ts'
import { StickerIcon } from '../retro/sticker-icons.tsx'

const RISE_PX = 40

interface ReactionBubblesProps {
  bubbles: readonly Bubble[]
  onDone: (id: string) => void
  large?: boolean
}

// Drawn over the avatar and out of the flow, so a reaction never moves anything on the table.
export function ReactionBubbles({ bubbles, onDone, large = false }: ReactionBubblesProps) {
  const { calm } = useMotionLevel()

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-full left-1/2 z-30 size-0"
    >
      <AnimatePresence>
        {bubbles.map((bubble) => (
          <motion.span
            key={bubble.id}
            data-reaction-bubble=""
            className={`absolute bottom-0 grid -translate-x-1/2 place-items-center rounded-full border border-border bg-surface shadow-small-card ${large ? 'size-14' : 'size-9'}`}
            style={{ marginLeft: bubble.offsetX }}
            initial={{ opacity: 0, y: 0 }}
            animate={{ opacity: [0, 1, 1, 0], y: calm ? 0 : -RISE_PX }}
            transition={{ duration: MOTION.duration.rise, ease: 'easeOut' }}
            onAnimationComplete={() => onDone(bubble.id)}
          >
            <StickerIcon kind={bubble.kind} className={large ? 'size-8' : 'size-5'} />
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  )
}
