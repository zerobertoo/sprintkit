import { useId } from 'react'

// Inline instead of <img> so the two cards follow the app theme and not the system theme.
export function BrandMark({ className = 'size-8' }: { className?: string }) {
  const maskId = useId()

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
          <rect width="64" height="64" fill="#fff" />
          <rect
            x="9.5"
            y="13"
            width="28"
            height="40"
            rx="6"
            transform="rotate(-12 23.5 33)"
            fill="#000"
            stroke="#000"
            strokeWidth="5"
            strokeLinejoin="round"
          />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <rect
          x="27.5"
          y="11"
          width="28"
          height="40"
          rx="6"
          transform="rotate(12 41.5 31)"
          fill="var(--ochre)"
        />
      </g>
      <rect
        x="9.5"
        y="13"
        width="28"
        height="40"
        rx="6"
        transform="rotate(-12 23.5 33)"
        fill="var(--primary)"
      />
    </svg>
  )
}
