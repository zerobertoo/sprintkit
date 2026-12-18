import { Volume2, VolumeX } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useSoundStore } from '../../stores/sound-store.ts'
import { Button } from './button.tsx'

// The icon changes with the state, so it never rests on color alone.
export function SoundToggle() {
  const copy = useCopy()
  const muted = useSoundStore((state) => state.muted)
  const toggleMuted = useSoundStore((state) => state.toggleMuted)
  const label = muted ? copy.sound.unmute : copy.sound.mute

  return (
    <Button
      variant="outline"
      size="icon"
      className="rounded-full"
      aria-pressed={muted}
      aria-label={label}
      title={label}
      onClick={toggleMuted}
    >
      {muted ? (
        <VolumeX className="size-4" aria-hidden="true" />
      ) : (
        <Volume2 className="size-4" aria-hidden="true" />
      )}
    </Button>
  )
}
