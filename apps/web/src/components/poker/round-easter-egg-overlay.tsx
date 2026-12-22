import { ROUND_EASTER_EGG, type RoundEasterEgg } from '@sprintkit/shared'
import { AnimatePresence, motion, type TargetAndTransition } from 'motion/react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { EASTER_EGG_VISIBLE_MS, easterEggDelayMs } from '../../lib/easter-egg-timing.ts'
import { isSoftwareRendering } from '../../lib/effects/render-capability.ts'
import { type CardTone, PlayingCard } from './playing-card.tsx'

const RAINING_CARDS = 18

interface RoundEasterEggOverlayProps {
  easterEgg: RoundEasterEgg | null
  round: number
  active: boolean
  card: string
  voters: number
  seatCount: number
  reducedMotion: boolean
}

interface PlayingEasterEgg {
  kind: RoundEasterEgg
  card: string
  voters: number
}

// Deterministic "random" so a re-render never reshuffles the cards mid-animation.
function pseudoRandom(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}

interface EasterEggLook {
  cardTone: CardTone
  titleClassName: string
  cardEntryRotate: number
  cardEntryDelay: number
  cardSway: { animate: TargetAndTransition; duration: number; delay: number } | null
  titleByLetter: { startY: number } | null
}

const EASTER_EGG_LOOKS: Record<RoundEasterEgg, EasterEggLook> = {
  [ROUND_EASTER_EGG.unanimous]: {
    cardTone: 'primary',
    titleClassName: 'text-primary',
    cardEntryRotate: -18,
    cardEntryDelay: 0.3,
    cardSway: null,
    titleByLetter: null,
  },
  [ROUND_EASTER_EGG.nobodyKnows]: {
    cardTone: 'accent',
    titleClassName: 'text-foreground',
    cardEntryRotate: 14,
    cardEntryDelay: 0.1,
    cardSway: { animate: { rotate: [-9, 9, -9], y: [0, -6, 0] }, duration: 2.2, delay: 0.9 },
    titleByLetter: { startY: -140 },
  },
}

function BigCard({ kind, card }: { kind: RoundEasterEgg; card: string }) {
  const look = EASTER_EGG_LOOKS[kind]
  return (
    <motion.div
      className="relative z-10 h-56 w-40 min-[480px]:h-72 min-[480px]:w-52"
      initial={{ scale: 0, rotate: look.cardEntryRotate }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{
        type: 'spring',
        stiffness: 260,
        damping: 13,
        delay: look.cardEntryDelay,
      }}
    >
      <motion.div
        className="h-full w-full rounded-lg shadow-card"
        animate={look.cardSway?.animate}
        transition={
          look.cardSway
            ? {
                duration: look.cardSway.duration,
                repeat: Number.POSITIVE_INFINITY,
                ease: 'easeInOut',
                delay: look.cardSway.delay,
              }
            : undefined
        }
      >
        <PlayingCard value={card} tone={look.cardTone} size="large" />
      </motion.div>
    </motion.div>
  )
}

function Title({ text, tone, delay }: { text: string; tone: RoundEasterEgg; delay: number }) {
  const look = EASTER_EGG_LOOKS[tone]
  const className = `flex flex-wrap justify-center font-serif text-5xl leading-none min-[480px]:text-7xl ${look.titleClassName}`
  const { titleByLetter } = look
  if (!titleByLetter) {
    return (
      <motion.h2
        className={className}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay, duration: 0.35, ease: 'easeOut' }}
      >
        {text}
      </motion.h2>
    )
  }
  return (
    <h2 className={className}>
      {Array.from(text).map((letter, index) => (
        <motion.span
          key={index}
          className="inline-block whitespace-pre"
          initial={{
            y: titleByLetter.startY,
            opacity: 0,
            rotate: index % 2 ? 14 : -14,
          }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 12, delay: delay + index * 0.05 }}
        >
          {letter}
        </motion.span>
      ))}
    </h2>
  )
}

function UnanimousScene({ card, voters }: { card: string; voters: number }) {
  const copy = useCopy()

  return (
    <>
      <BigCard kind="unanimous" card={card} />
      <div className="relative z-10 mt-10 flex flex-col items-center gap-3 px-4 text-center">
        <Title text={copy.easterEgg.unanimousTitle} tone="unanimous" delay={0.6} />
        <motion.p
          className="text-sm text-muted-foreground"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9, duration: 0.3 }}
        >
          {copy.easterEgg.unanimousNote(voters)}
        </motion.p>
      </div>
    </>
  )
}

function NobodyKnowsScene() {
  const copy = useCopy()
  const raining = useMemo(
    () =>
      Array.from({ length: RAINING_CARDS }, (_, index) => ({
        left: (index / RAINING_CARDS) * 100 + pseudoRandom(index + 7) * 4,
        rotate: (pseudoRandom(index + 90) - 0.5) * 90,
        spin: (pseudoRandom(index + 3) - 0.5) * 320,
        delay: 0.1 + pseudoRandom(index + 55) * 1.8,
        duration: 2.4 + pseudoRandom(index + 21) * 1.6,
      })),
    [],
  )

  return (
    <>
      {raining.map((item, index) => (
        <motion.div
          key={index}
          className="absolute -top-24 h-[4.5rem] w-12"
          style={{ left: `${item.left}%` }}
          initial={{ y: 0, rotate: item.rotate, opacity: 0.95 }}
          animate={{ y: '125vh', rotate: item.rotate + item.spin }}
          transition={{ delay: item.delay, duration: item.duration, ease: 'easeIn' }}
        >
          <PlayingCard value="?" tone={index % 3 === 0 ? 'ochre' : 'paper'} size="seat" />
        </motion.div>
      ))}
      <BigCard kind="nobody-knows" card="?" />
      <div className="relative z-10 mt-10 flex flex-col items-center gap-3 px-4 text-center">
        <Title text={copy.easterEgg.nobodyKnowsTitle} tone="nobody-knows" delay={0.5} />
        <motion.p
          className="font-mono text-2xl text-primary"
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: 1, scale: 1, rotate: [0, -4, 4, 0] }}
          transition={{ delay: 1.4, duration: 0.6 }}
        >
          {'¯\\_(ツ)_/¯'}
        </motion.p>
        <motion.p
          className="text-sm text-muted-foreground"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.8, duration: 0.4 }}
        >
          {copy.easterEgg.nobodyKnowsNote}
        </motion.p>
      </div>
    </>
  )
}

const EASTER_EGG_SCENES: Record<RoundEasterEgg, (playing: PlayingEasterEgg) => ReactNode> = {
  [ROUND_EASTER_EGG.unanimous]: ({ card, voters }) => (
    <UnanimousScene card={card} voters={voters} />
  ),
  [ROUND_EASTER_EGG.nobodyKnows]: () => <NobodyKnowsScene />,
}

/**
 * Full-screen moment for the round's easter eggs. It never blocks the page (the facilitator can
 * start the next round right away) and plays once per round on every screen in the room.
 */
export function RoundEasterEggOverlay({
  easterEgg,
  round,
  active,
  card,
  voters,
  seatCount,
  reducedMotion,
}: RoundEasterEggOverlayProps) {
  const [playing, setPlaying] = useState<PlayingEasterEgg | null>(null)
  const [softwareRendering] = useState(isSoftwareRendering)
  const [playedRound, setPlayedRound] = useState<number | null>(null)

  useEffect(() => {
    if (!active || reducedMotion || easterEgg === null || playedRound === round) return
    const timer = setTimeout(() => {
      setPlayedRound(round)
      setPlaying({ kind: easterEgg, card, voters })
    }, easterEggDelayMs(seatCount))
    return () => clearTimeout(timer)
  }, [active, reducedMotion, easterEgg, playedRound, round, card, voters, seatCount])

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => setPlaying(null), EASTER_EGG_VISIBLE_MS[playing.kind])
    return () => clearTimeout(timer)
  }, [playing])

  // A key or a tap ends the scene early: the facilitator is waiting to move on.
  useEffect(() => {
    if (!playing) return
    const dismiss = () => setPlaying(null)
    window.addEventListener('keydown', dismiss)
    window.addEventListener('pointerdown', dismiss)
    return () => {
      window.removeEventListener('keydown', dismiss)
      window.removeEventListener('pointerdown', dismiss)
    }
  }, [playing])

  // A new round (or leaving the reveal) ends the moment at once.
  useEffect(() => {
    if (!active) setPlaying(null)
  }, [active])

  return (
    <AnimatePresence>
      {playing && (
        <motion.div
          key={`${round}-${playing.kind}`}
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden ${softwareRendering ? '' : 'backdrop-blur-[2px]'}`}
          style={{ background: 'color-mix(in srgb, var(--background) 78%, transparent)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
        >
          {EASTER_EGG_SCENES[playing.kind](playing)}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
