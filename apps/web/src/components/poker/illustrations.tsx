import { useId } from 'react'

interface IllustrationProps {
  className?: string
}

// Colors come from the theme tokens, so both illustrations follow light and dark.
function TableWithCard({
  className,
  children,
}: IllustrationProps & { children?: React.ReactNode }) {
  const patternId = useId()

  return (
    <svg viewBox="0 0 168 118" className={className} aria-hidden="true">
      <defs>
        <pattern
          id={patternId}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <path d="M0 0H8" stroke="var(--primary-foreground)" strokeOpacity="0.22" />
          <path d="M0 0V8" stroke="var(--primary-foreground)" strokeOpacity="0.22" />
        </pattern>
      </defs>
      <rect x="4" y="22" width="160" height="92" rx="46" fill="var(--primary)" />
      <rect
        x="12"
        y="30"
        width="144"
        height="76"
        rx="38"
        fill="var(--table)"
        stroke="var(--table-ring)"
      />
      <rect
        x="20"
        y="38"
        width="128"
        height="60"
        rx="30"
        fill="none"
        stroke="var(--table-ring)"
        strokeDasharray="5 5"
      />
      <g transform="rotate(24 108 70)">
        <rect x="92" y="44" width="32" height="46" rx="4" fill="var(--primary)" />
        <rect x="92" y="44" width="32" height="46" rx="4" fill={`url(#${patternId})`} />
        <rect
          x="96"
          y="48"
          width="24"
          height="38"
          rx="2"
          fill="none"
          stroke="var(--primary-foreground)"
          strokeOpacity="0.35"
        />
        <circle cx="108" cy="67" r="7" fill="var(--primary)" />
        <circle
          cx="108"
          cy="67"
          r="7"
          fill="none"
          stroke="var(--primary-foreground)"
          strokeOpacity="0.5"
        />
      </g>
      {children}
    </svg>
  )
}

export function RoomNotFoundIllustration({ className }: IllustrationProps) {
  return (
    <TableWithCard className={className}>
      <g
        fill="none"
        stroke="var(--danger)"
        strokeWidth="5"
        strokeLinecap="round"
        transform="translate(52 66)"
      >
        <path d="M-9 -9L9 9" />
        <path d="M9 -9L-9 9" />
      </g>
      <g stroke="var(--danger)" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M136 6L132 16" />
        <path d="M148 10L142 18" />
        <path d="M156 20L148 24" />
      </g>
    </TableWithCard>
  )
}
