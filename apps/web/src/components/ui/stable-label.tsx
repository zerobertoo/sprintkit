interface StableLabelProps {
  labels: readonly string[]
  current: string
  align?: 'start' | 'center'
}

// Every label occupies the same cell, so the control is as wide as the longest one and never resizes when the text changes.
export function StableLabel({ labels, current, align = 'center' }: StableLabelProps) {
  return (
    <span
      className={`inline-grid ${align === 'start' ? 'justify-items-start' : 'justify-items-center'}`}
    >
      {labels.map((label) => (
        <span
          key={label}
          className={`col-start-1 row-start-1 ${label === current ? '' : 'invisible'}`}
        >
          {label}
        </span>
      ))}
    </span>
  )
}
