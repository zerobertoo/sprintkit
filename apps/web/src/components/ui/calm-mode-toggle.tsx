import { Leaf, Sparkles } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useMotionLevel } from '../../hooks/use-motion-level.ts'
import { useMotionStore } from '../../stores/motion-store.ts'
import { Button } from './button.tsx'

// The icon changes with the level, so the state never rests on color alone.
export function CalmModeToggle() {
  const copy = useCopy()
  const { level, fromSystem } = useMotionLevel()
  const setChoice = useMotionStore((state) => state.setChoice)
  const calm = level === 'calm'
  const label = fromSystem
    ? copy.motion.calmFromSystem
    : calm
      ? copy.motion.calmOff
      : copy.motion.calmOn

  return (
    <Button
      variant="outline"
      size="icon"
      className="rounded-full"
      aria-pressed={calm}
      aria-label={label}
      title={label}
      onClick={() => setChoice(calm ? 'full' : 'calm')}
    >
      {calm ? (
        <Leaf className="size-4" aria-hidden="true" />
      ) : (
        <Sparkles className="size-4" aria-hidden="true" />
      )}
    </Button>
  )
}
