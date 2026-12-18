interface StableLabelProps {
  labels: readonly string[]
  current: string
}

// Every label occupies the same cell, so the control is as wide as the longest one and never resizes when the text changes.
export function StableLabel({ labels, current }: StableLabelProps) {
  return (
    <span className="inline-grid justify-items-center">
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
