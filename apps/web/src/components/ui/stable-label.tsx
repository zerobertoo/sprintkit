interface StableLabelProps {
  labels: readonly string[]
  current: string
  align?: 'start' | 'center'
}

// All labels share one grid cell, so the control never resizes when the text changes.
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
