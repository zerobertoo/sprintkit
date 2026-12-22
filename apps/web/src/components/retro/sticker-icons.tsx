import {
  Confetti,
  Eyes,
  Heart,
  type Icon,
  Question,
  SmileyWink,
  ThumbsUp,
  WarningCircle,
} from '@phosphor-icons/react'
import type { RetroStickerKind } from '@sprintkit/shared'

interface StickerIconProps {
  kind: RetroStickerKind
  className?: string
}

// One theme token per sticker; mixing several tones inside one icon read as noise.
const ARTWORK: Record<RetroStickerKind, { icon: Icon; color: string }> = {
  agree: { icon: ThumbsUp, color: 'var(--primary)' },
  important: { icon: WarningCircle, color: 'var(--danger)' },
  love: { icon: Heart, color: 'var(--danger)' },
  funny: { icon: SmileyWink, color: 'var(--ochre)' },
  celebrate: { icon: Confetti, color: 'var(--ochre)' },
  confused: { icon: Question, color: 'var(--muted-foreground)' },
  look: { icon: Eyes, color: 'var(--foreground)' },
}

export function StickerIcon({ kind, className = 'size-5' }: StickerIconProps) {
  const { icon: Artwork, color } = ARTWORK[kind]
  return (
    <Artwork
      weight="fill"
      color={color}
      className={className}
      aria-hidden="true"
      focusable="false"
    />
  )
}
