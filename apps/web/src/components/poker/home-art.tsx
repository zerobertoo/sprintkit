import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { useCopy } from '../../hooks/use-copy.ts'
import { avatarDataUriOf } from '../../lib/avatar.ts'
import { type CardTone, PlayingCard } from './playing-card.tsx'

interface ArtCard {
  value: string
  tone?: CardTone
  back?: boolean
  placement: string
}

const ART_CARDS: ArtCard[] = [
  { value: '3', tone: 'ochre', placement: '-translate-x-[7.5rem] translate-y-6 -rotate-[25deg]' },
  { value: '13', tone: 'paper', placement: 'translate-x-[7rem] -translate-y-2 rotate-[21deg]' },
  { value: '8', tone: 'accent', placement: '-translate-x-11 -translate-y-14 -rotate-[10deg]' },
  { value: '', back: true, placement: 'translate-x-12 translate-y-12 rotate-12' },
  { value: '5', tone: 'primary', placement: '-translate-x-7 translate-y-14 -rotate-[8deg]' },
]

const TEAMMATES = [
  { seed: 'ana', position: 'top-0 left-1/2' },
  { seed: 'bruno', position: 'top-[18%] left-[11%]' },
  { seed: 'carla', position: 'top-[18%] left-[89%]' },
  { seed: 'diego', position: 'top-[82%] left-[11%] max-[799px]:hidden' },
  { seed: 'elisa', position: 'top-[82%] left-[89%] max-[799px]:hidden' },
]

export function HomeArt({ covered }: { covered: boolean }) {
  const copy = useCopy()
  const reduced = useReducedMotion()
  const targetX = useMotionValue(0)
  const targetY = useMotionValue(0)
  const x = useSpring(targetX, { stiffness: 70, damping: 22 })
  const y = useSpring(targetY, { stiffness: 70, damping: 22 })

  return (
    <div
      className={`relative mx-auto h-[27rem] w-full max-w-[32rem] min-[800px]:h-[34rem] ${covered ? 'min-[800px]:invisible' : ''}`}
      onPointerMove={(event) => {
        if (reduced || event.pointerType === 'touch') return
        const rect = event.currentTarget.getBoundingClientRect()
        targetX.set((event.clientX - rect.left - rect.width / 2) / 22)
        targetY.set((event.clientY - rect.top - rect.height / 2) / 22)
      }}
      onPointerLeave={() => {
        targetX.set(0)
        targetY.set(0)
      }}
    >
      <div className="absolute top-6 left-1/2 aspect-square w-[min(28rem,90%)] -translate-x-1/2 rounded-full border border-border">
        <div className="absolute inset-9 rounded-full border border-dashed border-border" />
      </div>
      <motion.div className="absolute inset-0" style={{ x, y }} aria-hidden="true">
        {ART_CARDS.map((card, index) => (
          <div
            key={card.value || 'back'}
            className="absolute top-[28%] left-1/2 -ml-[4.5rem] h-52 w-36 min-[800px]:-ml-20 min-[800px]:h-60 min-[800px]:w-40"
            style={{ zIndex: index + 1 }}
          >
            <div className={card.placement}>
              <motion.div
                className="h-52 w-36 shadow-card min-[800px]:h-60 min-[800px]:w-40"
                initial={{ opacity: 0, y: 25 }}
                animate={{ opacity: 1, y: reduced ? 0 : [0, -9, 0] }}
                transition={{
                  opacity: { duration: 0.5, delay: index * 0.1 },
                  y: {
                    duration: 4.5 + index * 0.5,
                    repeat: reduced ? 0 : Number.POSITIVE_INFINITY,
                    ease: 'easeInOut',
                    delay: index * 0.3,
                  },
                }}
              >
                <PlayingCard value={card.value} tone={card.tone} back={card.back} size="large" />
              </motion.div>
            </div>
          </div>
        ))}
      </motion.div>
      <div
        className="pointer-events-none absolute top-6 left-1/2 z-10 aspect-square w-[min(28rem,90%)] -translate-x-1/2"
        aria-hidden="true"
      >
        {TEAMMATES.map(({ seed, position }) => (
          <img
            key={seed}
            src={avatarDataUriOf(seed)}
            alt=""
            className={`absolute size-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface shadow-small-card min-[800px]:size-14 ${position}`}
          />
        ))}
      </div>
      <p className="absolute bottom-2 w-full text-center font-mono text-xs text-muted-foreground">
        {copy.home.artCaption}
      </p>
    </div>
  )
}
