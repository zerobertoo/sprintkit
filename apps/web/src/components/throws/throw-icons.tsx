import { Confetti, PaperPlaneTilt } from '@phosphor-icons/react'
import type { RetroThrowKind } from '@sprintkit/shared'

interface ThrowIconProps {
  kind: RetroThrowKind
  className?: string
}

interface ArtworkProps {
  className: string
}

// Phosphor has no crumpled paper, so this one is drawn here. The facets share one color and
// differ only in opacity, which is what makes the ball read as folded paper instead of a blob.
function PaperBall({ className }: ArtworkProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      color="var(--muted-foreground)"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 3.2 7 5.2 4.2 10.4 6 16.4 11 20.6l3.4-.6L19.4 15l.6-5.2L16.4 5Z"
        fill="currentColor"
        opacity="0.35"
      />
      <path d="M12 3.2 7 5.2l1.6 5.4 4.2.8 3.6-6.4Z" fill="currentColor" opacity="0.9" />
      <path d="M7 5.2 4.2 10.4 6 16.4l2.6-5.8Z" fill="currentColor" opacity="0.6" />
      <path d="m8.6 10.6-2.6 5.8L11 20.6l1.8-9.2Z" fill="currentColor" opacity="0.75" />
      <path d="m12.8 11.4-1.8 9.2 3.4-.6 5-5-3-4.6Z" fill="currentColor" opacity="0.5" />
      <path d="m16.4 5-3.6 6.4 4 .1 3.2-1.7Z" fill="currentColor" opacity="0.7" />
    </svg>
  )
}

// Phosphor has no tomato either. Body, leaf and stem share one color, so a gap keeps the leaf
// readable above the body.
function Tomato({ className }: ArtworkProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      color="var(--danger)"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 9c-4.7 0-8 2.6-8 6 0 3.6 3.6 6.5 8 6.5s8-2.9 8-6.5c0-3.4-3.3-6-8-6Z"
        fill="currentColor"
      />
      <path
        d="M12 6.2 9 4.6l.9 1.9-2.6.4 4.7.9 4.7-.9-2.6-.4.9-1.9-3 1.6ZM12 6V2.5"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ThrowIcon({ kind, className = 'size-6' }: ThrowIconProps) {
  switch (kind) {
    case 'paper-plane':
      return (
        <PaperPlaneTilt
          weight="fill"
          color="var(--primary)"
          className={className}
          aria-hidden="true"
          focusable="false"
        />
      )
    case 'paper-ball':
      return <PaperBall className={className} />
    case 'tomato':
      return <Tomato className={className} />
    case 'confetti':
      return (
        <Confetti
          weight="fill"
          color="var(--olive)"
          className={className}
          aria-hidden="true"
          focusable="false"
        />
      )
  }
}
